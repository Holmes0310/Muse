// @vitest-environment node
import { mkdtemp, mkdir, writeFile, readFile, readdir, rm, symlink, lstat, rename } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it, vi } from 'vitest';
import { moveCaptureToTrash } from './trash';

vi.mock('node:fs/promises', async (original) => {
  const fs = await original<typeof import('node:fs/promises')>();
  return { ...fs, rename: vi.fn(fs.rename) };
});

it('moves the original into a recoverable folder without overwriting an existing same-named item', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'muse-trash-test-'));
  try {
    const trash = join(directory, 'trash');
    await mkdir(trash);
    const source = join(directory, 'capture.png');
    await writeFile(source, 'original image');
    await writeFile(join(trash, 'capture.png'), 'previous image');
    await moveCaptureToTrash(source, undefined, trash);
    await expect(readFile(source)).rejects.toMatchObject({ code: 'ENOENT' });
    expect(await readFile(join(trash, 'capture.png'), 'utf8')).toBe('previous image');
    const folder = (await readdir(trash)).find((entry) => entry !== 'capture.png')!;
    expect(await readFile(join(trash, folder, 'capture.png'), 'utf8')).toBe('original image');
  } finally { await rm(directory, { recursive: true, force: true }); }
});

it('leaves the screenshot untouched if the trash location is a symbolic link', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'muse-trash-link-'));
  try {
    const target = join(directory, 'target');
    await mkdir(target);
    const trash = join(directory, 'trash');
    await symlink(target, trash);
    const source = join(directory, 'capture.png');
    await writeFile(source, 'original image');
    await expect(moveCaptureToTrash(source, undefined, trash)).rejects.toThrow();
    expect(await readFile(source, 'utf8')).toBe('original image');
  } finally { await rm(directory, { recursive: true, force: true }); }
});

it('restores an image modified during the move instead of treating the newer version as saved', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'muse-trash-race-'));
  try {
    const trash = join(directory, 'trash');
    await mkdir(trash);
    const source = join(directory, 'capture.png');
    await writeFile(source, 'saved image');
    const expected = await lstat(source);
    const actual = await vi.importActual<typeof import('node:fs/promises')>('node:fs/promises');
    vi.mocked(rename).mockImplementationOnce(async (from, to) => {
      await actual.rename(from, to);
      await writeFile(to, 'newer modified image');
    });
    await expect(moveCaptureToTrash(source, expected, trash)).rejects.toMatchObject({ code: 'MUSE_CAPTURE_CHANGED' });
    expect(await readFile(source, 'utf8')).toBe('newer modified image');
    expect(await readdir(trash)).toEqual([]);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

it('never overwrites a new Desktop file when recovering a changed image from Trash', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'muse-trash-restore-race-'));
  try {
    const trash = join(directory, 'trash');
    await mkdir(trash);
    const source = join(directory, 'capture.png');
    await writeFile(source, 'saved image');
    const expected = await lstat(source);
    const actual = await vi.importActual<typeof import('node:fs/promises')>('node:fs/promises');
    vi.mocked(rename).mockImplementationOnce(async (from, to) => {
      await actual.rename(from, to);
      await writeFile(to, 'newer modified image');
      await writeFile(from, 'new Desktop image');
    });
    await expect(moveCaptureToTrash(source, expected, trash)).rejects.toMatchObject({ code: 'MUSE_CAPTURE_CHANGED' });
    expect(await readFile(source, 'utf8')).toBe('new Desktop image');
    const [folder] = await readdir(trash);
    expect(await readFile(join(trash, folder, 'capture.png'), 'utf8')).toBe('newer modified image');
  } finally { await rm(directory, { recursive: true, force: true }); }
});
