import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const exec = promisify(execFile);

// Host/Origin headers alone cannot prove a request came from this computer.
// Fail closed unless this macOS process actually listens only on loopback at the requested port.
export async function isLoopbackListener(port: number): Promise<boolean> {
  if (!Number.isInteger(port) || port < 1 || port > 65535) return false;
  try {
    const { stdout } = await exec('/usr/sbin/lsof', [
      '-nP', '-a', '-p', String(process.pid), `-iTCP:${port}`, '-sTCP:LISTEN', '-Fn',
    ], { timeout: 2000, maxBuffer: 16384 });
    const sockets = stdout.split('\n').filter((line) => line.startsWith('n')).map((line) => line.slice(1));
    return sockets.length > 0 && sockets.every((address) => address === `127.0.0.1:${port}` || address === `[::1]:${port}`);
  } catch { return false; }
}
