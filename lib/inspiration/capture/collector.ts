import { constants } from 'node:fs';
import { readdir, lstat, open } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { CaptureFileIdentity } from './trash';

export type CaptureItem = { id: string; name: string; mimeType: string; lastModified: number; base64: string };
export type CaptureReceipt = { desktop: 'kept' | 'trashed' | 'missing'; warning?: string };
type Candidate = { signature: string; since: number; delivered?: boolean; receipt?: Promise<CaptureReceipt> };
type Session = { token: string; started: number; touched: number; cleanupDesktop: boolean; seen: Set<string>; pending: Map<string, Candidate>; completed: Map<string, CaptureReceipt> };
const LEASE_MS = 10 * 60 * 1000;
const MAX_BYTES = 20 * 1024 * 1024;

// Desktop cleanup is permitted only after a delivered image has been saved.
export class ScreenshotCollector {
  private session?: Session;
  private starting = false;
  constructor(
    private directory: string,
    private isScreenshot: (path: string) => Promise<boolean>,
    private now = Date.now,
    private moveToTrash?: (path: string, expected: CaptureFileIdentity) => Promise<void>,
  ) {}

  async start(cleanupDesktop = false) {
    if (this.starting || (this.session && this.now() - this.session.touched < LEASE_MS)) {
      throw new Error('另一个页面正在收集，请先关闭它的收集开关。');
    }
    this.starting = true;
    try {
      if (cleanupDesktop && !this.moveToTrash) throw new Error('当前收集服务不支持移至废纸篓。');
      const started = this.now();
      const seen = new Set(await readdir(this.directory));
      this.session = { token: randomUUID(), started, touched: this.now(), cleanupDesktop, seen, pending: new Map(), completed: new Map() };
      return this.session.token;
    } finally { this.starting = false; }
  }

  private requireSession(token: string) {
    const session = this.session;
    if (!session || token !== session.token || this.now() - session.touched >= LEASE_MS) {
      throw new Error('收集已停止或会话已过期，请重新开启。');
    }
    return session;
  }

  stop(token: string) { this.requireSession(token); this.session = undefined; }

  async acknowledge(token: string, id: string): Promise<CaptureReceipt> {
    const session = this.requireSession(token);
    const completed = session.completed.get(id);
    if (completed) return completed;
    const entry = [...session.pending].find(([, value]) => value.signature === id);
    if (!entry || !entry[1].delivered) throw new Error('这张截图尚未发送给 Muse，无法确认保存。');
    const [name, candidate] = entry;
    candidate.receipt ??= (async (): Promise<CaptureReceipt> => {
      if (!session.cleanupDesktop) return { desktop: 'kept' };
      let inspectedSource = false;
      try {
        const path = join(this.directory, name);
        const stat = await lstat(path);
        inspectedSource = true;
        if (!stat.isFile() || stat.isSymbolicLink() || `${name}:${stat.ino}:${stat.size}:${stat.mtimeMs}` !== id) {
          return { desktop: 'kept', warning: `${name} 已保存到 Muse；桌面文件发生变化，已保留原图。` };
        }
        this.requireSession(token);
        await this.moveToTrash!(path, { ino: stat.ino, size: stat.size, mtimeMs: stat.mtimeMs });
        return { desktop: 'trashed' };
      } catch (error) {
        const code = (error as NodeJS.ErrnoException).code;
        if (code === 'ENOENT' && !inspectedSource) return { desktop: 'missing' };
        if (code === 'MUSE_CAPTURE_CHANGED' && error instanceof Error) return { desktop: 'kept', warning: `${name} 已保存到 Muse；${error.message}` };
        return { desktop: 'kept', warning: `${name} 已保存到 Muse，但未能移至废纸篓，桌面原图已保留。` };
      }
    })();
    const receipt = await candidate.receipt;
    session.completed.set(id, receipt);
    session.seen.add(name);
    session.pending.delete(name);
    return receipt;
  }

  async poll(token: string): Promise<CaptureItem[]> {
    const session = this.requireSession(token);
    session.touched = this.now();
    const names = await readdir(this.directory);
    for (const name of names) {
      if (session.seen.has(name) || !/^(Screenshot|Screen Shot|截屏|屏幕快照)[\s\d_-].*\.(png|jpe?g)$/i.test(name)) continue;
      const path = join(this.directory, name);
      try {
        const stat = await lstat(path);
        if (!stat.isFile() || stat.isSymbolicLink() || stat.birthtimeMs < session.started || !stat.size) continue;
        if (stat.size > MAX_BYTES) throw new Error('截图超过 20 MB，本次收集已暂停。请缩小截图后重新开启。');
        const signature = `${name}:${stat.ino}:${stat.size}:${stat.mtimeMs}`;
        const previous = session.pending.get(name);
        if (previous?.signature !== signature) {
          if (session.pending.size >= 200) throw new Error('待处理截图过多，请停止收集并检查素材库。');
          session.pending.set(name, { signature, since: this.now() });
          continue;
        }
        if (this.now() - previous.since < 1000 || !(await this.isScreenshot(path))) continue;
        const handle = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW);
        try {
          const before = await handle.stat();
          if (before.ino !== stat.ino || before.size !== stat.size || before.mtimeMs !== stat.mtimeMs) continue;
          const bytes = await handle.readFile();
          const after = await handle.stat();
          if (after.size !== before.size || after.mtimeMs !== before.mtimeMs || bytes.length !== before.size) continue;
          const png = bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'));
          const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
          if (!png && !jpeg) continue;
          this.requireSession(token);
          previous.delivered = true;
          return [{ id: signature, name, mimeType: png ? 'image/png' : 'image/jpeg', lastModified: stat.mtimeMs, base64: bytes.toString('base64') }];
        } finally { await handle.close(); }
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT' || (error as NodeJS.ErrnoException).code === 'ELOOP') continue;
        throw error;
      }
    }
    this.requireSession(token);
    return [];
  }
}
