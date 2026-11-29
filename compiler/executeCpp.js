import path from 'path';
import { performance } from 'perf_hooks';
import fs from 'fs/promises';
import { hasNativeCommand, toWslPath, spawnTool } from './wslHelper.js';

const MAX_OUTPUT_BYTES = 256 * 1024;
const outputPath = path.join(path.resolve(), 'outputs');

export const compileCpp = async (filepath) => {
  await fs.mkdir(outputPath, { recursive: true });
  const useWsl = !hasNativeCommand('g++');
  const jobID = path.basename(filepath, path.extname(filepath));
  const executableName = !useWsl && process.platform === 'win32' ? `${jobID}.exe` : jobID;
  const executablePath = path.join(outputPath, executableName);

  const srcArg = useWsl ? toWslPath(filepath) : filepath;
  const outArg = useWsl ? toWslPath(executablePath) : executablePath;

  return new Promise((resolve) => {
    const compile = spawnTool('g++', [srcArg, '-O2', '-o', outArg], {
      useWsl,
      timeoutSeconds: 15,
    });
    let compileErrors = '';

    compile.stderr.on('data', (data) => {
      if (compileErrors.length < MAX_OUTPUT_BYTES) {
        compileErrors += data.toString().slice(0, MAX_OUTPUT_BYTES - compileErrors.length);
      }
    });

    compile.on('close', (code) => {
      if (code !== 0) {
        return resolve({
          error: 'Compilation Failed',
          verdict: 'Compilation Error',
          detail: compileErrors.trim(),
        });
      }
      return resolve({ executablePath, useWsl });
    });

    compile.on('error', (err) => {
      return resolve({
        error: 'Compilation Failed',
        verdict: 'Compilation Error',
        detail: err.message,
      });
    });
  });
};

export const runCppBinary = (executablePath, input = '', timeoutMs = 5000, useWsl = !hasNativeCommand('g++')) => {
  return new Promise((resolve) => {
    const startTime = performance.now();
    let timedOut = false;
    let settled = false;

    const finish = (payload) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      resolve(payload);
    };

    const target = useWsl ? toWslPath(executablePath) : executablePath;
    const run = spawnTool(target, [], {
      useWsl,
      timeoutSeconds: Math.ceil(timeoutMs / 1000),
    });
    let stdout = '';
    let stderr = '';

    const timeout = setTimeout(() => {
      timedOut = true;
      run.kill('SIGKILL');
      finish({ error: 'Time Limit Exceeded', verdict: 'Time Limit Exceeded' });
    }, timeoutMs);

    if (input) {
      run.stdin.write(input);
    }
    run.stdin.end();

    run.stdout.on('data', (data) => {
      if (stdout.length < MAX_OUTPUT_BYTES) {
        stdout += data.toString().slice(0, MAX_OUTPUT_BYTES - stdout.length);
      }
    });

    run.stderr.on('data', (data) => {
      if (stderr.length < MAX_OUTPUT_BYTES) {
        stderr += data.toString().slice(0, MAX_OUTPUT_BYTES - stderr.length);
      }
    });

    run.on('close', (exitCode) => {
      if (timedOut) return;
      const endTime = performance.now();
      const timeTaken = +(endTime - startTime).toFixed(2);
      const memoryUsedKb = process.resourceUsage().rss / 1024;

      if (exitCode === 124 || exitCode === 137) {
        return finish({ error: 'Time Limit Exceeded', verdict: 'Time Limit Exceeded', time: timeTaken });
      }
      if (exitCode !== 0) {
        finish({
          error: 'Runtime Error',
          verdict: 'Runtime Error',
          detail: stderr.trim(),
          time: timeTaken,
          memory: memoryUsedKb,
        });
      } else {
        finish({ output: stdout.trim(), time: timeTaken, memory: memoryUsedKb });
      }
    });

    run.on('error', (err) => {
      finish({ error: 'Execution Failed', verdict: 'Runtime Error', detail: err.message });
    });
  });
};

export const executeCpp = async (filepath, input = '', timeoutMs = 5000) => {
  const compiled = await compileCpp(filepath);
  if (compiled.error) return compiled;
  try {
    return await runCppBinary(compiled.executablePath, input, timeoutMs, compiled.useWsl);
  } finally {
    await fs.unlink(compiled.executablePath).catch(() => {});
  }
};
