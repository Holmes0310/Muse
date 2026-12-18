// @vitest-environment node
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { isMacScreenshot } from './macMetadata';

it.skipIf(process.platform !== 'darwin')('reads real macOS screenshot attributes without accepting an ordinary image', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'muse-metadata-'));
  const path = join(directory, 'capture.png');
  try {
    await writeFile(path, 'fixture');
    expect(await isMacScreenshot(path)).toBe(false);
    await promisify(execFile)('/usr/bin/xattr', ['-w', 'com.apple.metadata:kMDItemIsScreenCapture',
      '<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><true/></plist>', path]);
    expect(await isMacScreenshot(path)).toBe(true);
    await promisify(execFile)('/usr/bin/xattr', ['-w', 'com.apple.metadata:kMDItemIsScreenCapture',
      '<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><false/></plist>', path]);
    expect(await isMacScreenshot(path)).toBe(false);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

it.skipIf(process.platform !== 'darwin')('recognizes the binary plist attribute written by the macOS screenshot shortcut', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'muse-binary-metadata-'));
  const path = join(directory, '截屏2026-10-17 10.00.00.png');
  try {
    await writeFile(path, 'fixture');
    // Actual kMDItemIsScreenCapture value: bplist00, true, offset table and trailer.
    const binaryTrue = '62706c697374303009080000000000000101000000000000000100000000000000000000000000000009';
    await promisify(execFile)('/usr/bin/xattr', ['-wx', 'com.apple.metadata:kMDItemIsScreenCapture', binaryTrue, path]);
    expect(await isMacScreenshot(path)).toBe(true);
  } finally { await rm(directory, { recursive: true, force: true }); }
});
