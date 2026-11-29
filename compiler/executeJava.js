import path from 'path';
import fs from 'fs/promises';
import { performance } from 'perf_hooks';
import { hasNativeCommand, toWslPath, spawnTool } from './wslHelper.js';

const MAX_OUTPUT_BYTES = 256 * 1024;

function extractMainClassName(code) {
  const publicClassMatch = code.match(/public\s+class\s+([A-Za-z_][A-Za-z0-9_]*)/);
  if (publicClassMatch) return publicClassMatch[1];
  const classMatch = code.match(/class\s+([A-Za-z_][A-Za-z0-9_]*)/);
  return classMatch ? classMatch[1] : 'Main';
}

function parseJavaCompileError(errorOutput) {
  const lines = errorOutput.split('\n');
  const firstLine = lines.find((line) => line.includes('error:')) || lines[0];

  if (/';' expected/.test(firstLine)) return 'Java Syntax Error: Missing semicolon (;)';
  if (/cannot find symbol/.test(firstLine)) return 'Java Compilation Error: Undefined variable or method';
  if (/incompatible types/.test(firstLine)) return 'Java Type Mismatch Error: Incompatible types';
  if (/missing return statement/.test(firstLine)) return 'Java Compilation Error: Missing return statement';
  if (/has private access/.test(firstLine)) return 'Java Compilation Error: Access Modifier Issue (Private method or variable)';
  if (/is already defined/.test(firstLine)) return 'Java Compilation Error: Duplicate Class or Method Name';
  if (/unreachable statement/.test(firstLine)) return 'Java Compilation Error: Unreachable Code';
  return `Java Compilation Error: ${firstLine}`;
}

function parseJavaRuntimeError(errorOutput) {
  const lines = errorOutput.split('\n');
  const firstLine = lines.find((line) => line.includes('Exception in thread "main"')) || lines[0];

  if (/java.lang.NullPointerException/.test(errorOutput)) return 'Java Runtime Error: Null Pointer Exception';
  if (/java.lang.ArrayIndexOutOfBoundsException/.test(errorOutput)) return 'Java Runtime Error: Array Index Out of Bounds';
  if (/java.lang.ArithmeticException/.test(errorOutput)) return 'Java Runtime Error: Arithmetic Exception (Division by zero)';
  if (/java.lang.StackOverflowError/.test(errorOutput)) return 'Java Stack Overflow Error: Infinite or deep recursion';
  if (/java.lang.OutOfMemoryError/.test(errorOutput)) return 'Java Memory Error: Out of memory';
  return `Java Runtime Error: ${firstLine}`;
}

export const compileJava = async (filepath) => {
  const useWsl = !hasNativeCommand('javac');
  const code = await fs.readFile(filepath, 'utf8');
  const className = extractMainClassName(code);
  const jobID = path.basename(filepath, path.extname(filepath));
  const workDir = path.join(path.dirname(filepath), `java_${jobID}`);
  await fs.mkdir(workDir, { recursive: true });
  const javaFilePath = path.join(workDir, `${className}.java`);
  await fs.writeFile(javaFilePath, code);

  const fileArg = useWsl ? toWslPath(javaFilePath) : javaFilePath;

  return new Promise((resolve) => {
    const compile = spawnTool('javac', [fileArg], {
      useWsl,
      timeoutSeconds: 15,
      cwd: workDir,
    });
    let compileErrors = '';

    compile.stderr.on('data', (data) => {
      if (compileErrors.length < MAX_OUTPUT_BYTES) {
        compileErrors += data.toString().slice(0, MAX_OUTPUT_BYTES - compileErrors.length);
      }
    });

    compile.on('close', (codeExit) => {
      if (codeExit !== 0) {
        return resolve({
          error: parseJavaCompileError(compileErrors),
          verdict: 'Compilation Error',
          detail: compileErrors.trim(),
          workDir,
        });
      }
      return resolve({ workDir, className, useWsl });
    });

    compile.on('error', (err) => {
      return resolve({
        error: 'Failed to start Java compiler (javac)',
        verdict: 'Compilation Error',
        detail: err.message,
        workDir,
      });
    });
  });
};

export const runJavaClass = (workDir, className, input = '', timeoutMs = 5000, useWsl = !hasNativeCommand('java')) => {
  return new Promise((resolve) => {
    const startTime = performance.now();
    let timedOut = false;
    let settled = false;
    let output = '';
    let errorOutput = '';

    const finish = (payload) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      resolve(payload);
    };

    const cpArg = useWsl ? toWslPath(workDir) : workDir;
    const javaProcess = spawnTool('java', ['-Xmx256m', '-cp', cpArg, className], {
      useWsl,
      timeoutSeconds: Math.ceil(timeoutMs / 1000),
      cwd: workDir,
    });

    const timeout = setTimeout(() => {
      timedOut = true;
      javaProcess.kill('SIGKILL');
      finish({ error: 'Time Limit Exceeded', verdict: 'Time Limit Exceeded' });
    }, timeoutMs);

    if (input) {
      javaProcess.stdin.write(input);
    }
    javaProcess.stdin.end();

    javaProcess.stdout.on('data', (data) => {
      if (output.length < MAX_OUTPUT_BYTES) {
        output += data.toString().slice(0, MAX_OUTPUT_BYTES - output.length);
      }
    });

    javaProcess.stderr.on('data', (data) => {
      if (errorOutput.length < MAX_OUTPUT_BYTES) {
        errorOutput += data.toString().slice(0, MAX_OUTPUT_BYTES - errorOutput.length);
      }
    });

    javaProcess.on('close', (code) => {
      if (timedOut) return;

      const endTime = performance.now();
      const execTime = +(endTime - startTime).toFixed(2);
      const memUsageKb = process.memoryUsage().rss / 1024;

      if (code === 124 || code === 137) {
        return finish({ error: 'Time Limit Exceeded', verdict: 'Time Limit Exceeded', time: execTime });
      }
      if (code !== 0) {
        finish({
          error: parseJavaRuntimeError(errorOutput),
          verdict: 'Runtime Error',
          detail: errorOutput.trim(),
          time: execTime,
          memory: memUsageKb,
        });
      } else {
        finish({
          output: output.trim(),
          time: execTime,
          memory: memUsageKb,
        });
      }
    });

    javaProcess.on('error', (err) => {
      finish({
        error: 'Failed to start Java process',
        verdict: 'Runtime Error',
        detail: err.message,
      });
    });
  });
};

export const executeJava = async (filepath, input = '', timeoutMs = 5000) => {
  const compiled = await compileJava(filepath);
  if (compiled.error) {
    if (compiled.workDir) {
      await fs.rm(compiled.workDir, { recursive: true, force: true }).catch(() => {});
    }
    return compiled;
  }
  try {
    return await runJavaClass(compiled.workDir, compiled.className, input, timeoutMs, compiled.useWsl);
  } finally {
    await fs.rm(compiled.workDir, { recursive: true, force: true }).catch(() => {});
  }
};
