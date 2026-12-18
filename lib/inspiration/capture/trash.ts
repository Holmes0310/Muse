import { lstat, mkdir, rename, rmdir, link, unlink } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { randomUUID } from 'node:crypto';

export type CaptureFileIdentity = { ino: number; size: number; mtimeMs: number };

class CaptureChangedError extends Error {
  readonly code = 'MUSE_CAPTURE_CHANGED';
}

function matches(actual: CaptureFileIdentity, expected: CaptureFileIdentity) {
  return actual.ino === expected.ino && actual.size === expected.size && actual.mtimeMs === expected.mtimeMs;
}

export async function moveCaptureToTrash(path: string, expected?: CaptureFileIdentity, trashDirectory = join(homedir(), '.Trash')) {
  const trash = await lstat(trashDirectory);
  if (!trash.isDirectory() || trash.isSymbolicLink()) throw new Error('废纸篓不可用');
  // A private folder preserves the original filename without overwriting any trash item.
  const destination = join(trashDirectory, `Muse-${randomUUID()}`);
  await mkdir(destination, { mode: 0o700 });
  const movedPath = join(destination, basename(path));
  try {
    if (expected) {
      const before = await lstat(path);
      if (!before.isFile() || before.isSymbolicLink() || !matches(before, expected)) {
        throw new CaptureChangedError('桌面文件发生变化，已保留原图。');
      }
    }
    await rename(path, movedPath);
    if (expected) {
      const after = await lstat(movedPath);
      if (!after.isFile() || after.isSymbolicLink() || !matches(after, expected)) {
        try {
          // link is exclusive: restoring must never overwrite a newly created Desktop file.
          await link(movedPath, path);
          await unlink(movedPath);
        } catch {
          throw new CaptureChangedError('桌面文件发生变化，较新的文件已保留在废纸篓的 Muse 文件夹中。');
        }
        throw new CaptureChangedError('桌面文件发生变化，已恢复原图。');
      }
    }
  } catch (error) {
    await rmdir(destination).catch(() => {});
    throw error;
  }
}
