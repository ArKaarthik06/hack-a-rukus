import { execFileSync, spawn } from 'child_process';

const WSL_DISTRO = process.env.WSL_DISTRO || 'Ubuntu-22.04';
const commandAvailabilityCache = new Map();

export function hasNativeCommand(cmd) {
  if (process.platform !== 'win32') return true;
  if (process.env.FORCE_WSL === 'true') return false;
  if (commandAvailabilityCache.has(cmd)) {
    return commandAvailabilityCache.get(cmd);
  }
  try {
    execFileSync('where', [cmd], { stdio: 'ignore' });
    commandAvailabilityCache.set(cmd, true);
    return true;
  } catch {
    commandAvailabilityCache.set(cmd, false);
    return false;
  }
}

export function toWslPath(winPath) {
  if (!winPath) return winPath;
  const normalized = winPath.replace(/\\/g, '/');
  const driveMatch = normalized.match(/^([A-Za-z]):\/(.*)$/);
  if (!driveMatch) return normalized;
  return `/mnt/${driveMatch[1].toLowerCase()}/${driveMatch[2]}`;
}

export function spawnTool(cmd, args = [], { useWsl = false, timeoutSeconds = null, cwd = undefined } = {}) {
  if (!useWsl) {
    return spawn(cmd, args, cwd ? { cwd } : {});
  }

  const wslArgs = ['-d', WSL_DISTRO, '--'];
  if (timeoutSeconds && timeoutSeconds > 0) {
    wslArgs.push('timeout', '-k', '1', `${timeoutSeconds}s`);
  }
  wslArgs.push(cmd, ...args);
  return spawn('wsl', wslArgs);
}
