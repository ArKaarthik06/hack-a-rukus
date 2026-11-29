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
  res.json({ status: "ok", service: "online-judge-compiler" });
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
      return res.json({
        success: false,
        error: finalResult,
        detail: failOutput,
        uuid,
        totalTime,
        finalScore: 0,
        finalResult,
      });
    }

    return res.json({
      success: true,
      output: "All testcases passed!",
      uuid,
      totalTime,
      finalScore: 0,
      finalResult,
    });
  } catch (error) {
    console.error("Error in /submit:", error);
    return res.status(500).json({
      success: false,
      error: "Internal server error",
      detail: error.message || "Unknown error",
    });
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

compiler.post("/run", async (req, res) => {
  const { format, code, input } = req.body;
  const lang = normalizeLang(format);
  if (!lang) {
    return res.status(400).json({ success: false, error: "Unsupported language" });
  }
  if (!code) {
    return res.status(400).json({ success: false, error: "Code not provided" });
  }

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
      return res.json({ success: false, error: result.error, detail: result.detail || "" });
    }

    return res.json({ success: true, output: result.output, time: result.time, memory: result.memory });
  } catch (err) {
    console.error("Error running code:", err);
    return res.status(500).json({ success: false, error: "Internal server error", detail: err.message });
  } finally {
    await fs.unlink(filePath).catch(() => {});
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
