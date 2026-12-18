import type { InspirationAsset } from '../types';
import type { CaptureItem, CaptureReceipt } from './collector';

export type CaptureAction = 'status' | 'start' | 'poll' | 'ack' | 'stop';
export type CapturePayload = { token?: string; id?: string; cleanupDesktop?: boolean };
export type CaptureResponse = { available?: boolean; reason?: string; token?: string; items?: CaptureItem[] } & Partial<CaptureReceipt>;
export type PreparedCapture = { file: File; fingerprint: string; thumbnail: { blob: Blob; width: number; height: number } };
export type CaptureClientState = {
  availability: 'checking' | 'available' | 'unavailable';
  phase: 'idle' | 'starting' | 'collecting' | 'stopping' | 'error';
  cleanupDesktop: boolean;
  savedCount: number;
  trashedCount: number;
  error: string | null;
  warning: string | null;
};
type Dependencies = {
  request: (action: CaptureAction, payload?: CapturePayload) => Promise<CaptureResponse>;
  prepare: (item: CaptureItem) => Promise<PreparedCapture>;
  save: (prepared: PreparedCapture) => Promise<InspirationAsset>;
};

export const INITIAL_CAPTURE_STATE: CaptureClientState = {
  availability: 'checking', phase: 'idle', cleanupDesktop: true,
  savedCount: 0, trashedCount: 0, error: null, warning: null,
};

export class ScreenshotCaptureClient {
  private state = INITIAL_CAPTURE_STATE;
  private listeners = new Set<() => void>();
  private generation = 0;
  private token: string | null = null;
  private starting?: Promise<void>;
  private loop?: Promise<void>;
  private cancelWait?: () => void;
  private onSaved?: (asset: InspirationAsset, first: boolean) => void | Promise<void>;
  constructor(private dependencies: Dependencies) {}

  getSnapshot = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };
  setOnSaved(handler: typeof this.onSaved) { this.onSaved = handler; }
  private update(patch: Partial<CaptureClientState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((listener) => listener());
  }
  setCleanupDesktop(value: boolean) {
    if (['idle', 'error'].includes(this.state.phase)) this.update({ cleanupDesktop: value });
  }

  async checkAvailability() {
    try {
      const response = await this.dependencies.request('status');
      this.update({ availability: response.available ? 'available' : 'unavailable', error: response.available ? null : response.reason ?? '截图收集仅支持本机 macOS。' });
    } catch (error) {
      this.update({ availability: 'unavailable', error: error instanceof Error ? error.message : '无法连接截图收集服务。' });
    }
  }

  async start() {
    if (this.state.availability !== 'available' || !['idle', 'error'].includes(this.state.phase)) return;
    const run = ++this.generation;
    this.update({ phase: 'starting', savedCount: 0, trashedCount: 0, error: null, warning: null });
    this.starting = this.begin(run);
    await this.starting;
  }

  private async begin(run: number) {
    try {
      const response = await this.dependencies.request('start', { cleanupDesktop: this.state.cleanupDesktop });
      if (!response.token) throw new Error('截图收集服务没有返回有效会话，请重试。');
      if (run !== this.generation) { await this.dependencies.request('stop', { token: response.token }); return; }
      this.token = response.token;
      this.update({ phase: 'collecting' });
      this.loop = this.collect(run, response.token);
    } catch (error) {
      if (run === this.generation) this.update({ phase: 'error', error: error instanceof Error ? error.message : '开启截图收集失败。' });
    }
  }

  private async collect(run: number, token: string) {
    const current = () => run === this.generation;
    try {
      while (current()) {
        const response = await this.dependencies.request('poll', { token });
        if (!Array.isArray(response.items)) throw new Error('截图收集响应无效，请重新开启。');
        for (const item of response.items) {
          if (!current()) return;
          const prepared = await this.dependencies.prepare(item);
          if (!current()) return;
          const asset = await this.dependencies.save(prepared);
          const first = this.state.savedCount === 0;
          this.update({ savedCount: this.state.savedCount + 1 });
          await this.onSaved?.(asset, first);
          // A stopped session may finish saving, but must not remove its Desktop copy.
          if (!current()) return;
          const receipt = await this.dependencies.request('ack', { token, id: item.id });
          if (!current()) return;
          if (receipt.desktop === 'trashed') this.update({ trashedCount: this.state.trashedCount + 1 });
          if (receipt.warning) this.update({ warning: receipt.warning });
        }
        if (current()) await this.wait();
      }
    } catch (error) {
      if (!current()) return;
      this.token = null;
      await this.dependencies.request('stop', { token }).catch(() => {});
      if (current()) this.update({ phase: 'error', error: error instanceof Error ? error.message : '截图收集失败，桌面原图已保留。' });
    }
  }

  private wait() {
    return new Promise<void>((resolve) => {
      const done = () => { clearTimeout(timer); this.cancelWait = undefined; resolve(); };
      const timer = setTimeout(done, 1500);
      this.cancelWait = done;
    });
  }

  async stop() {
    const run = ++this.generation;
    const token = this.token;
    this.token = null;
    this.cancelWait?.();
    this.update({ phase: 'stopping' });
    await Promise.allSettled([
      this.starting, this.loop,
      token ? this.dependencies.request('stop', { token }) : undefined,
    ]);
    if (run === this.generation) this.update({ phase: 'idle' });
  }
}
