import { spawn } from 'child_process';
import { performance } from 'perf_hooks';

const MAX_OUTPUT_BYTES = 256 * 1024;
const PYTHON_CMD = process.env.PYTHON_CMD || (process.platform === 'win32' ? 'python' : 'python3');

export const executePy = async (filepath, input = '', timeoutMs = 5000) => {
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

    const pyProcess = spawn(PYTHON_CMD, [filepath]);

    let stdoutData = '';
    let stderrData = '';

    const timeout = setTimeout(() => {
      timedOut = true;
      pyProcess.kill('SIGKILL');
      finish({ error: 'Time Limit Exceeded', verdict: 'Time Limit Exceeded' });
    }, timeoutMs);

    if (input) {
      pyProcess.stdin.write(input);
    }
    pyProcess.stdin.end();

    pyProcess.stdout.on('data', (data) => {
      if (stdoutData.length < MAX_OUTPUT_BYTES) {
        stdoutData += data.toString().slice(0, MAX_OUTPUT_BYTES - stdoutData.length);
      }
    });

    pyProcess.stderr.on('data', (data) => {
      if (stderrData.length < MAX_OUTPUT_BYTES) {
        stderrData += data.toString().slice(0, MAX_OUTPUT_BYTES - stderrData.length);
      }
    });

    pyProcess.on('close', (exitCode) => {
      if (timedOut) return;

      const endTime = performance.now();
      const timeTaken = +(endTime - startTime).toFixed(2);
      const memoryUsedKb = process.resourceUsage().rss / 1024;

      if (exitCode !== 0) {
        const errorType = parsePythonError(stderrData);
        finish({
          error: errorType,
          verdict: 'Runtime Error',
          detail: stderrData.trim(),
          time: timeTaken,
          memory: memoryUsedKb,
        });
      } else {
        finish({
          output: stdoutData.trim(),
          time: timeTaken,
          memory: memoryUsedKb,
        });
      }
    });

    pyProcess.on('error', (err) => {
      finish({
        error: `Failed to start Python process: ${err.message}`,
        verdict: 'Runtime Error',
        detail: err.message,
      });
    });
  });
};

function parsePythonError(stderrData) {
  if (!stderrData) return 'Unknown Python Error';

  const lines = stderrData.trim().split('\n');
  const lastLine = lines[lines.length - 1].trim();
  const errorType = lastLine.includes(':') ? lastLine.split(':')[0].trim() : lastLine;

  if (/SyntaxError/.test(errorType)) return 'Python Syntax Error: Invalid syntax detected';
  if (/IndentationError/.test(errorType)) return 'Python Indentation Error: Incorrect indentation';
  if (/NameError/.test(errorType)) return 'Python Name Error: Undefined variable or function';
  if (/TypeError/.test(errorType)) return 'Python Type Error: Operation on incompatible data types';
  if (/IndexError/.test(errorType)) return 'Python Index Error: Index out of range';
  if (/KeyError/.test(errorType)) return 'Python Key Error: Key not found in dictionary';
  if (/ZeroDivisionError/.test(errorType)) return 'Python Zero Division Error: Division by zero';
  if (/AttributeError/.test(errorType)) return 'Python Attribute Error: Invalid attribute or method call';
  if (/ImportError/.test(errorType)) return 'Python Import Error: Failed to import module or object';
  if (/ModuleNotFoundError/.test(errorType)) return 'Python Module Not Found: Requested module not found';
  if (/ValueError/.test(errorType)) return 'Python Value Error: Incorrect value';
  if (/RuntimeError/.test(errorType)) return 'Python Runtime Error: Error during program execution';
  if (/RecursionError/.test(errorType)) return 'Python Recursion Error: Maximum recursion depth exceeded';
  if (/FileNotFoundError/.test(errorType)) return 'Python File Not Found Error: Specified file does not exist';
  if (/TimeoutExpired/.test(stderrData)) return 'Python Runtime Error: Execution timed out';
  return `Python Error: ${lastLine}`;
}
