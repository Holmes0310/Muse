import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const exec = promisify(execFile);
export async function isMacScreenshot(path: string): Promise<boolean> {
  try {
    const { stdout } = await exec('/usr/bin/xattr', ['-px', 'com.apple.metadata:kMDItemIsScreenCapture', path], {
      timeout: 2000, maxBuffer: 16384,
    });
    // xattr's text printer truncates binary plists at NUL; hex output preserves the trailer.
    const hex = stdout.replace(/\s/g, '');
    if (!/^(?:[\da-f]{2})+$/i.test(hex)) return false;
    const plist = Buffer.from(hex, 'hex');
    const value = await new Promise<string>((resolve, reject) => {
      const child = execFile('/usr/bin/plutil', ['-p', '-'],
        { timeout: 2000, maxBuffer: 4096 }, (error, output) => error ? reject(error) : resolve(output));
      child.stdin?.on('error', reject);
      child.stdin?.end(plist);
    });
    return value.trim() === '1';
  } catch {
    return false;
  }
}
