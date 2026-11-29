import crypto from 'crypto';
import express from 'express';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import AiHintCache from '../models/aiHintCache.js';

dotenv.config();

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
const MAX_MEMORY_CACHE_SIZE = 500;

// L1 in-memory cache + in-flight request deduplication so concurrent users share one model call
const memoryHintCache = new Map();
const inFlightRequests = new Map();

const router = express.Router();

let aiAssistanceEnabled = true; // by default enabled for showcasing

function normalizeText(value) {
  return value.replace(/\r\n/g, '\n').trim();
}

function buildHintCacheKey(model, problemDescription, codeBase) {
  return crypto
    .createHash('sha256')
    .update(`${model}\n---\n${problemDescription}\n---\n${codeBase}`)
    .digest('hex');
}

function buildStandardHintMessages(problemDescription, codeBase) {
  return [
    {
      role: 'system',
      content:
        'You are a deterministic coding-contest hint generator. Provide one standardized, concise hint that applies equally to every participant for this problem. Do not address any individual user, do not write a full solution, and keep the hint to 2-3 short, actionable sentences focusing only on the core idea or edge case to watch out for.',
    },
    {
      role: 'user',
      content: [
        'Generate a single canonical hint for this coding problem.',
        '',
        'Problem Description:',
        problemDescription || '(No description provided)',
        '',
        'Base Code:',
        codeBase || '(No base code provided)',
      ].join('\n'),
    },
  ];
}

async function getCachedHint(cacheKey) {
  if (memoryHintCache.has(cacheKey)) {
    return memoryHintCache.get(cacheKey);
  }

  if (mongoose.connection.readyState === 1) {
    const doc = await AiHintCache.findOne({ cacheKey }).lean();
    if (doc?.hint) {
      memoryHintCache.set(cacheKey, doc.hint);
      return doc.hint;
    }
  }

  return null;
}

async function setCachedHint(cacheKey, model, hint) {
  if (memoryHintCache.size >= MAX_MEMORY_CACHE_SIZE && !memoryHintCache.has(cacheKey)) {
    const oldestKey = memoryHintCache.keys().next().value;
    if (oldestKey !== undefined) {
      memoryHintCache.delete(oldestKey);
    }
  }
  memoryHintCache.set(cacheKey, hint);

  if (mongoose.connection.readyState === 1) {
    await AiHintCache.updateOne(
      { cacheKey },
      { $setOnInsert: { cacheKey, model, hint } },
      { upsert: true }
    ).catch((err) => {
      console.error('Failed to persist AI hint cache:', err.message);
    });
  }
}

async function fetchGroqHint(problemDescription, codeBase) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    const err = new Error('AI hint service is not configured (missing GROQ_API_KEY)');
    err.status = 503;
    throw err;
  }

  const response = await fetch(GROQ_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      messages: buildStandardHintMessages(problemDescription, codeBase),
      temperature: 0,
      max_completion_tokens: 1024,
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data?.error?.message || `Groq API failed (HTTP ${response.status})`;
    const err = new Error(message);
    err.status = response.status >= 400 && response.status < 600 ? response.status : 502;
    throw err;
  }

  const hint = data?.choices?.[0]?.message?.content?.trim();
  if (!hint) {
    const err = new Error('Model returned an empty hint.');
    err.status = 502;
    throw err;
  }

  return hint;
}

router.get('/enabled', requireAuth, (req, res) => {
  res.json({ enabled: aiAssistanceEnabled });
});

router.post('/enabled', requireAuth, requireAdmin, (req, res) => {
  const { enabled } = req.body;

  if (typeof enabled !== 'boolean') {
    return res.status(400).json({ error: "'enabled' must be a boolean" });
  }

  aiAssistanceEnabled = enabled;
  res.json({ enabled: aiAssistanceEnabled });
});

export async function getOrCreateHint(problemDescription, codeBase) {
  const cleanDescription = normalizeText(problemDescription);
  const cleanCodeBase = normalizeText(codeBase);
  const cacheKey = buildHintCacheKey(GROQ_MODEL, cleanDescription, cleanCodeBase);

  const cachedHint = await getCachedHint(cacheKey);
  if (cachedHint) {
    return { hint: cachedHint, cached: true };
  }

  let pendingPromise = inFlightRequests.get(cacheKey);
  let isOriginator = false;
  if (!pendingPromise) {
    isOriginator = true;
    pendingPromise = (async () => {
      const hint = await fetchGroqHint(cleanDescription, cleanCodeBase);
      await setCachedHint(cacheKey, GROQ_MODEL, hint);
      return hint;
    })().finally(() => {
      inFlightRequests.delete(cacheKey);
    });
    inFlightRequests.set(cacheKey, pendingPromise);
  }

  const hint = await pendingPromise;
  return { hint, cached: !isOriginator };
}

// POST endpoint to generate (or return cached) canonical AI hint
router.post('/generate-hint', requireAuth, async (req, res) => {
  if (!aiAssistanceEnabled) {
    return res.status(403).json({ error: 'AI assistance is currently disabled' });
  }

  const { problemDescription, codeBase } = req.body;

  if (typeof problemDescription !== 'string' || typeof codeBase !== 'string') {
    return res.status(400).json({ error: "'problemDescription' and 'codeBase' must be strings" });
  }

  try {
    const result = await getOrCreateHint(problemDescription, codeBase);
    return res.json(result);
  } catch (error) {
    console.error('Groq hint generation error:', error);
    return res
      .status(error.status || 500)
      .json({ error: error.message || 'Failed to generate hint' });
  }
});

export default router;
