import express from "express";
import cors from "cors";
import { generateFile } from "./generateFile.js";
import { executePy } from "./executePy.js";
import { executeJava, compileJava, runJavaClass } from "./executeJava.js";
import { executeCpp, compileCpp, runCppBinary } from "./executeCpp.js";
import fs from "fs/promises";
import fsSync from "fs";
import path from "path";
import { v4 as uuidv4 } from "uuid";

const compiler = express();
const PORT = process.env.PORT || 5175;
const MAX_CONCURRENT_JOBS = Math.max(1, Number(process.env.MAX_CONCURRENT_JOBS) || 4);
const MAX_QUEUE_SIZE = Math.max(1, Number(process.env.MAX_QUEUE_SIZE) || 100);
const QUEUE_WAIT_TIMEOUT_MS = Math.max(1000, Number(process.env.QUEUE_WAIT_TIMEOUT_MS) || 30_000);

let activeJobs = 0;
const jobQueue = [];

function drainQueue() {
  while (activeJobs < MAX_CONCURRENT_JOBS && jobQueue.length > 0) {
    const next = jobQueue.shift();
    if (next.settled) continue;
    next.settled = true;
    clearTimeout(next.timer);
    activeJobs += 1;
    next.run();
  }
}

function enqueueExecution(taskFn) {
  return new Promise((resolve, reject) => {
    const startTask = () => {
      Promise.resolve()
        .then(taskFn)
        .then(resolve, reject)
        .finally(() => {
          activeJobs = Math.max(0, activeJobs - 1);
          drainQueue();
        });
    };

    if (activeJobs < MAX_CONCURRENT_JOBS) {
      activeJobs += 1;
      startTask();
      return;
    }

    if (jobQueue.length >= MAX_QUEUE_SIZE) {
      const err = new Error("Compiler queue is full");
      err.status = 503;
      return reject(err);
    }

    const entry = {
      settled: false,
      run: startTask,
      timer: null,
    };

    entry.timer = setTimeout(() => {
      if (entry.settled) return;
      entry.settled = true;
      const idx = jobQueue.indexOf(entry);
      if (idx !== -1) jobQueue.splice(idx, 1);
      const err = new Error("Compiler queue wait timed out");
      err.status = 503;
      reject(err);
    }, QUEUE_WAIT_TIMEOUT_MS);

    jobQueue.push(entry);
  });
}

compiler.use(cors());
compiler.use(express.urlencoded({ extended: true }));
compiler.use(express.json({ limit: "1mb" }));

const outputPath = path.join(path.resolve(), "outputs");
if (!fsSync.existsSync(outputPath)) {
  fsSync.mkdirSync(outputPath, { recursive: true });
}

const submissionsDir = path.join(path.resolve(), "submissions");
if (!fsSync.existsSync(submissionsDir)) {
  fsSync.mkdirSync(submissionsDir, { recursive: true });
}

function normalizeLang(format = "") {
  const lang = format.toLowerCase();
  if (lang === "py" || lang === "python") return "py";
  if (lang === "cpp" || lang === "c++") return "cpp";
  if (lang === "java") return "java";
  return null;
}

compiler.get("/health", (req, res) => {
  res.json({
    status: "ok",
    service: "online-judge-compiler",
    activeJobs,
    queuedJobs: jobQueue.length,
    maxConcurrentJobs: MAX_CONCURRENT_JOBS,
  });
});

compiler.post("/submit", async (req, res) => {
  const { format, code, problemId, userId, testcases } = req.body;

  if (!code) return res.status(400).json({ success: false, error: "Code not provided" });
  if (!problemId) return res.status(400).json({ success: false, error: "Problem ID not provided" });
  if (!userId) return res.status(400).json({ success: false, error: "User ID not provided" });

  const lang = normalizeLang(format);
  if (!lang) return res.status(400).json({ success: false, error: `Unsupported language: ${format}` });

  if (!testcases || !testcases.length) {
    return res.status(400).json({ success: false, error: "No testcases found for the problem" });
  }

  try {
    const payload = await enqueueExecution(async () => {
      let filepath;
      let compiledArtifact = null;

      try {
        const generated = await generateFile(lang, code);
        filepath = generated.filepath;
        const uuid = generated.uuid;

        let totalTime = 0;
        let finalResult = "Accepted";
        let failOutput = null;

        // Compile once before testcase loop for compiled languages
        let runSingleCase;
        if (lang === "cpp") {
          const compiled = await compileCpp(filepath);
          if (compiled.error) {
            finalResult = compiled.verdict || "Compilation Error";
            failOutput = compiled.detail || compiled.error;
          } else {
            compiledArtifact = { type: "cpp", path: compiled.executablePath };
            runSingleCase = (inputStr) => runCppBinary(compiled.executablePath, inputStr, 5000, compiled.useWsl);
          }
        } else if (lang === "java") {
          const compiled = await compileJava(filepath);
          if (compiled.error) {
            finalResult = compiled.verdict || "Compilation Error";
            failOutput = compiled.detail || compiled.error;
            if (compiled.workDir) {
              compiledArtifact = { type: "java", path: compiled.workDir };
            }
          } else {
            compiledArtifact = { type: "java", path: compiled.workDir };
            runSingleCase = (inputStr) => runJavaClass(compiled.workDir, compiled.className, inputStr, 5000, compiled.useWsl);
          }
        } else {
          runSingleCase = (inputStr) => executePy(filepath, inputStr);
        }

        if (runSingleCase) {
          for (let i = 0; i < testcases.length; i++) {
            const testcase = testcases[i];
            const inputStr = testcase.input || "";
            const expectedOutput = (testcase.output || "").trim().replace(/\r\n/g, "\n");

            const result = await runSingleCase(inputStr);
            totalTime += result.time || 0;

            if (result.error) {
              finalResult = result.verdict || "Runtime Error";
              failOutput = `Testcase ${i + 1}: ${result.error}${result.detail ? `\n${result.detail}` : ""}`;
              break;
            }

            const actualOutput = (result.output || "").trim().replace(/\r\n/g, "\n");
            if (actualOutput !== expectedOutput) {
              finalResult = "Wrong Answer";
              failOutput = `Wrong Answer on Testcase ${i + 1}\nExpected:\n${expectedOutput}\nGot:\n${actualOutput}`;
              break;
            }
          }
        }

        const hasError = finalResult !== "Accepted";
        const outputFilePath = path.join(outputPath, `${uuid}.out`);
        const outputLog = hasError ? `${finalResult}\n\n${failOutput || ""}` : "All testcases passed!";
        await fs.writeFile(outputFilePath, outputLog);

        const savedSourcePath = path.join(submissionsDir, `${uuid}.${lang}`);
        await fs.copyFile(filepath, savedSourcePath);

        if (hasError) {
          return {
            success: false,
            error: finalResult,
            detail: failOutput,
            uuid,
            totalTime,
            finalScore: 0,
            finalResult,
          };
        }

        return {
          success: true,
          output: "All testcases passed!",
          uuid,
          totalTime,
          finalScore: 0,
          finalResult,
        };
      } finally {
        if (filepath) {
          await fs.unlink(filepath).catch(() => {});
        }
        if (compiledArtifact?.type === "cpp") {
          await fs.unlink(compiledArtifact.path).catch(() => {});
        } else if (compiledArtifact?.type === "java") {
          await fs.rm(compiledArtifact.path, { recursive: true, force: true }).catch(() => {});
        }
      }
    });

    return res.json(payload);
  } catch (error) {
    if (error?.status === 503) {
      res.set("Retry-After", "5");
      return res.status(503).json({
        success: false,
        error: "Compiler busy",
        detail: error.message,
      });
    }
    console.error("Error in /submit:", error);
    return res.status(500).json({
      success: false,
      error: "Internal server error",
      detail: error.message || "Unknown error",
    });
  }
});

compiler.post("/run", async (req, res) => {
  const { format, code, input } = req.body;
  const lang = normalizeLang(format);
  if (!lang) {
    return res.status(400).json({ success: false, error: "Unsupported language" });
  }
  if (!code) {
    return res.status(400).json({ success: false, error: "Code not provided" });
  }

  try {
    const payload = await enqueueExecution(async () => {
      const tempDir = path.resolve("./codes");
      await fs.mkdir(tempDir, { recursive: true });
      const filePath = path.join(tempDir, `run_${uuidv4()}.${lang}`);

      try {
        await fs.writeFile(filePath, code);

        let result;
        if (lang === "py") {
          result = await executePy(filePath, input || "");
        } else if (lang === "cpp") {
          result = await executeCpp(filePath, input || "");
        } else {
          result = await executeJava(filePath, input || "");
        }

        if (result.error) {
          return { success: false, error: result.error, detail: result.detail || "" };
        }

        return { success: true, output: result.output, time: result.time, memory: result.memory };
      } finally {
        await fs.unlink(filePath).catch(() => {});
      }
    });

    return res.json(payload);
  } catch (err) {
    if (err?.status === 503) {
      res.set("Retry-After", "5");
      return res.status(503).json({
        success: false,
        error: "Compiler busy",
        detail: err.message,
      });
    }
    console.error("Error running code:", err);
    return res.status(500).json({ success: false, error: "Internal server error", detail: err.message });
  }
});

compiler.listen(PORT, (error) => {
  if (error) {
    console.error("Error starting the server:", error);
  } else {
    console.log(`✅ Compiler server started on port ${PORT}`);
  }
});

export default compiler;
