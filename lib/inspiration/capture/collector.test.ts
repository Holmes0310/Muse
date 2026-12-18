// @vitest-environment node
import { mkdtemp, writeFile, rm, symlink, readFile, mkdir, rename } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ScreenshotCollector } from './collector';
import { moveCaptureToTrash } from './trash';

describe('local screenshot collection', () => {
  let directory: string;
  let clock: number;
  let collector: ScreenshotCollector;
  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'muse-capture-test-'));
    clock = Date.now();
    collector = new ScreenshotCollector(directory, async (path) => path.endsWith('.png'), () => clock);
  });
  afterEach(async () => { await rm(directory, { recursive: true, force: true }); });
  const png = Buffer.from('89504e470d0a1a0a00000000', 'hex');
  const name = 'Screenshot 2026-10-16 at 10.00.00.png';

  it('excludes preexisting files and unrelated images, copies new screenshots only after stable writes', async () => {
    await writeFile(join(directory, 'Screenshot old.png'), png);
    const token = await collector.start();
    await writeFile(join(directory, 'photo.png'), png);
    await writeFile(join(directory, name), png);
    expect(await collector.poll(token)).toEqual([]);
    clock += 1500;
    const items = await collector.poll(token);
    expect(items.map((item) => item.name)).toEqual([name]);
    expect(Buffer.from(items[0].base64, 'base64')).toEqual(png);
    expect(await readFile(join(directory, name))).toEqual(png);
    expect((await collector.poll(token)).length).toBe(1);
    await collector.acknowledge(token, items[0].id);
    expect(await collector.poll(token)).toEqual([]);
  });

  it('waits again after a file grows and rejects links out of the desktop', async () => {
    const token = await collector.start();
    await writeFile(join(directory, name), png);
    await symlink(join(directory, name), join(directory, 'Screenshot alias.png'));
    await collector.poll(token);
    await writeFile(join(directory, name), Buffer.concat([png, png]));
    clock += 1500;
    expect(await collector.poll(token)).toEqual([]);
    clock += 1500;
    expect((await collector.poll(token)).map((item) => item.name)).toEqual([name]);
  });

  it('requires screenshot metadata as well as a screenshot filename', async () => {
    collector = new ScreenshotCollector(directory, async () => false, () => clock);
    const token = await collector.start();
    await writeFile(join(directory, name), png);
    await collector.poll(token);
    clock += 1500;
    expect(await collector.poll(token)).toEqual([]);
  });

  it('rejects invalid tokens and competing collectors, then excludes files created while stopped', async () => {
    const token = await collector.start();
    await expect(collector.start()).rejects.toThrow();
    await expect(collector.poll('wrong')).rejects.toThrow();
    collector.stop(token);
    await writeFile(join(directory, name), png);
    await expect(collector.poll(token)).rejects.toThrow();
    const next = await collector.start();
    clock += 1500;
    expect(await collector.poll(next)).toEqual([]);
  });

  it('expires abandoned sessions instead of silently collecting after a long absence', async () => {
    const token = await collector.start();
    clock += 11 * 60 * 1000;
    await expect(collector.poll(token)).rejects.toThrow();
    await expect(collector.start()).resolves.toBeTypeOf('string');
  });

  it('only removes a delivered screenshot after the client confirms saving, preserving old desktop files', async () => {
    const trash = join(directory, 'trash');
    await mkdir(trash);
    await writeFile(join(directory, 'Screenshot old.png'), png);
    collector = new ScreenshotCollector(directory, async () => true, () => clock,
      async (path) => { await rename(path, join(trash, name)); });
    const token = await collector.start(true);
    await writeFile(join(directory, name), png);
    await collector.poll(token);
    clock += 1500;
    const [item] = await collector.poll(token);
    expect(await readFile(join(directory, name))).toEqual(png);
    await expect(collector.acknowledge(token, 'not-delivered')).rejects.toThrow();
    expect((await collector.acknowledge(token, item.id)).desktop).toBe('trashed');
    await expect(readFile(join(directory, name))).rejects.toMatchObject({ code: 'ENOENT' });
    expect(await readFile(join(trash, name))).toEqual(png);
    expect(await readFile(join(directory, 'Screenshot old.png'))).toEqual(png);
    expect((await collector.acknowledge(token, item.id)).desktop).toBe('trashed');
  });

  it('keeps a changed desktop file instead of trashing data different from the saved image', async () => {
    collector = new ScreenshotCollector(directory, async () => true, () => clock,
      async (path) => { await rename(path, join(directory, 'unexpected-trash.png')); });
    const token = await collector.start(true);
    await writeFile(join(directory, name), png);
    await collector.poll(token);
    clock += 1500;
    const [item] = await collector.poll(token);
    await writeFile(join(directory, name), 'edited screenshot');
    expect((await collector.acknowledge(token, item.id)).desktop).toBe('kept');
    expect(await readFile(join(directory, name), 'utf8')).toBe('edited screenshot');
  });

  it('retains the desktop original and reports a recoverable warning when trash access fails', async () => {
    collector = new ScreenshotCollector(directory, async () => true, () => clock,
      async () => { throw new Error('Trash access denied'); });
    const token = await collector.start(true);
    await writeFile(join(directory, name), png);
    await collector.poll(token);
    clock += 1500;
    const [item] = await collector.poll(token);
    const result = await collector.acknowledge(token, item.id);
    expect(result.desktop).toBe('kept');
    expect(result.warning).toBeTruthy();
    expect(await readFile(join(directory, name))).toEqual(png);
    expect(await collector.poll(token)).toEqual([]);
  });

  it('retains a replacement written after acknowledgment validation but before the move', async () => {
    const trash = join(directory, 'trash');
    await mkdir(trash);
    collector = new ScreenshotCollector(directory, async () => true, () => clock,
      async (path, expected) => {
        await writeFile(path, 'newer edited image');
        await moveCaptureToTrash(path, expected, trash);
      });
    const token = await collector.start(true);
    await writeFile(join(directory, name), png);
    await collector.poll(token);
    clock += 1500;
    const [item] = await collector.poll(token);
    const result = await collector.acknowledge(token, item.id);
    expect(result.desktop).toBe('kept');
    expect(result.warning).toBeTruthy();
    expect(await readFile(join(directory, name), 'utf8')).toBe('newer edited image');
  });
});
