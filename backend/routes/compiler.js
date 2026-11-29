import crypto from 'crypto';
import express from 'express';
import Problem from '../models/problem.js';
import Submission from '../models/submission.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

const COMPILER_URL = process.env.COMPILER_IP || 'http://127.0.0.1:5175';

// Per-user concurrency lock & sliding-window rate limiter
const activeUserExecutions = new Set();
const userCooldownMap = new Map(); // userId -> last request timestamp (ms)
const userWindowMap = new Map();   // userId -> array of timestamps in last 60s
const recentRunCache = new Map();  // hash -> { data, expiresAt }

const MIN_COOLDOWN_MS = 2000;
const RATE_WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 15;
const RUN_CACHE_TTL_MS = 30_000;
const MAX_RUN_CACHE_SIZE = 200;

function handleApiError(res, error, defaultMsg = 'Server error') {
  console.error(error);
  if (!res.headersSent) {
    res.status(500).json({ error: defaultMsg });
  }
}

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function checkAndTrackRateLimit(userId) {
  const now = Date.now();

  if (activeUserExecutions.has(userId)) {
    return {
      blocked: true,
      status: 429,
      retryAfterSec: 2,
      error: 'Execution already in progress',
      detail: 'Please wait for your current Run or Submit request to finish.',
    };
  }

  const lastAt = userCooldownMap.get(userId) || 0;
  const elapsed = now - lastAt;
  if (elapsed < MIN_COOLDOWN_MS) {
    const waitSec = Math.ceil((MIN_COOLDOWN_MS - elapsed) / 1000);
    return {
      blocked: true,
      status: 429,
      retryAfterSec: waitSec,
      error: 'Too many requests',
      detail: `Please wait ${waitSec}s before running or submitting again.`,
    };
  }

  const recent = (userWindowMap.get(userId) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (recent.length >= MAX_REQUESTS_PER_WINDOW) {
    const oldest = recent[0];
    const waitSec = Math.max(1, Math.ceil((RATE_WINDOW_MS - (now - oldest)) / 1000));
    userWindowMap.set(userId, recent);
    return {
      blocked: true,
      status: 429,
      retryAfterSec: waitSec,
      error: 'Rate limit exceeded',
      detail: `Maximum ${MAX_REQUESTS_PER_WINDOW} executions per minute allowed. Try again in ${waitSec}s.`,
    };
  }

  recent.push(now);
  userWindowMap.set(userId, recent);
  userCooldownMap.set(userId, now);
  return { blocked: false };
}

function getCachedRun(runKey) {
  const entry = recentRunCache.get(runKey);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    recentRunCache.delete(runKey);
    return null;
  }
  return entry.data;
}

function setCachedRun(runKey, data) {
  if (recentRunCache.size >= MAX_RUN_CACHE_SIZE && !recentRunCache.has(runKey)) {
    const oldestKey = recentRunCache.keys().next().value;
    if (oldestKey !== undefined) {
      recentRunCache.delete(oldestKey);
    }
  }
  recentRunCache.set(runKey, {
    data,
    expiresAt: Date.now() + RUN_CACHE_TTL_MS,
  });
}

// POST /submit — fetch problem testcases, block duplicates/spam, forward to compiler, then save submission record
router.post('/submit', requireAuth, async (req, res) => {
  const { lang, code, problemId, contestId, input = '' } = req.body;
  const userId = req.user.id;
  const userName = req.user.name;

  if (!lang || !code || !problemId) {
    return res.status(400).json({ error: "Missing required fields: 'lang', 'code', 'problemId'." });
  }

  const rateCheck = checkAndTrackRateLimit(userId);
  if (rateCheck.blocked) {
    res.set('Retry-After', String(rateCheck.retryAfterSec));
    return res.status(rateCheck.status).json({
      error: rateCheck.error,
      detail: rateCheck.detail,
    });
  }

  activeUserExecutions.add(userId);
  try {
    const problemData = await Problem.findOne({ id: problemId }).lean();
    if (!problemData) {
      return res.status(404).json({ error: 'Problem not found' });
    }

    const testcases = problemData.testcases || [];
    const normalizedContestId = contestId || null;
    const codeHash = sha256(
      JSON.stringify({
        problemId,
        contestId: normalizedContestId,
        lang: String(lang).toLowerCase(),
        code,
        testcases,
      })
    );

    const existingDuplicate = await Submission.findOne({
      user: userId,
      problem: problemId,
      contestId: normalizedContestId,
      codeHash,
    })
      .sort({ submittedAt: -1 })
      .lean();

    if (existingDuplicate) {
      return res.status(409).json({
        error: 'Duplicate submission',
        detail: `You already submitted this exact code (Previous verdict: ${existingDuplicate.result}). Modify your code before submitting again.`,
        duplicate: true,
        previousResult: existingDuplicate.result,
        previousSubmissionId: existingDuplicate.submissionId,
      });
    }

    const score = problemData.score;
    const submitPayload = {
      format: lang,
      code,
      problemId,
      userId,
      contestId: normalizedContestId,
      userName,
      input,
      testcases,
      score,
    };

    const compilerResponse = await fetch(`${COMPILER_URL}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(submitPayload),
    });

    if (!compilerResponse.ok) {
      const text = await compilerResponse.text();
      return res.status(502).json({ error: 'Compiler service error', detail: text });
    }

    const data = await compilerResponse.json();
    const submissionId = data.uuid || null;
    const finalScore = problemData.score || 0;
    const allowedResults = new Set([
      'Accepted',
      'Wrong Answer',
      'Runtime Error',
      'Time Limit Exceeded',
      'Compilation Error',
    ]);
    const rawResult = data.finalResult || (data.success ? 'Accepted' : 'Wrong Answer');
    const finalResult = allowedResults.has(rawResult) ? rawResult : 'Wrong Answer';
    const totalTime = data.totalTime ?? null;

    if (!submissionId) {
      console.warn('No submissionId returned from compiler API; skipping submission record save.');
      return res.json(data);
    }

    try {
      await Submission.create({
        problem: problemId,
        user: userId,
        contestId: normalizedContestId,
        submissionId,
        username: userName || 'Anonymous',
        lang: String(lang).toLowerCase(),
        codeHash,
        score: finalResult === 'Accepted' ? finalScore : 0,
        result: finalResult,
        time: totalTime,
        memory: null,
      });
    } catch (submissionSaveError) {
      console.error('Error saving submission record:', submissionSaveError);
    }

    return res.json(data);
  } catch (error) {
    handleApiError(res, error, 'Submission failed');
  } finally {
    activeUserExecutions.delete(userId);
  }
});

// POST /run — rate-limited & cached identical runs per user
router.post('/run', requireAuth, async (req, res) => {
  const { lang, code, input = '' } = req.body;
  const userId = req.user.id;

  if (!lang || !code) {
    return res.status(400).json({ error: "Missing required fields: 'lang', 'code'." });
  }

  const runKey = sha256(
    JSON.stringify({
      userId,
      lang: String(lang).toLowerCase(),
      code,
      input,
    })
  );

  const cached = getCachedRun(runKey);
  if (cached) {
    return res.json({ ...cached, cached: true });
  }

  const rateCheck = checkAndTrackRateLimit(userId);
  if (rateCheck.blocked) {
    res.set('Retry-After', String(rateCheck.retryAfterSec));
    return res.status(rateCheck.status).json({
      error: rateCheck.error,
      detail: rateCheck.detail,
    });
  }

  activeUserExecutions.add(userId);
  try {
    const response = await fetch(`${COMPILER_URL}/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ format: lang, code, input }),
    });
    const data = await response.json();
    if (response.ok) {
      setCachedRun(runKey, data);
    }
    return res.json(data);
  } catch (error) {
    handleApiError(res, error, 'Execution failed');
  } finally {
    activeUserExecutions.delete(userId);
  }
});

export default router;
