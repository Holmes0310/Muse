// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest';
import type { InspirationAsset } from '../types';
import { ScreenshotCaptureClient } from './client';

const clients: ScreenshotCaptureClient[] = [];
afterEach(async () => { await Promise.all(clients.splice(0).map((client) => client.stop())); });
const item = { id: 'capture-1', name: 'Screenshot 2026-10-17.png', base64: 'aW1hZ2U=', mimeType: 'image/png', lastModified: 1 };
const asset = { id: 'asset-1', sourceId: 'today', fileName: item.name } as InspirationAsset;

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}

function setup(save = async () => asset) {
  let delivered = false;
  const actions: string[] = [];
  const request = vi.fn(async (action: string) => {
    actions.push(action);
    if (action === 'status') return { available: true };
    if (action === 'start') return { token: 'session-1' };
    if (action === 'poll') {
      const items = delivered ? [] : [item];
      delivered = true;
      return { items };
    }
    return { desktop: 'trashed' as const };
  });
  const prepare = vi.fn(async () => ({ file: new File(['image'], item.name), fingerprint: 'asset-1', thumbnail: { blob: new Blob(['thumb']), width: 10, height: 10 } }));
  const client = new ScreenshotCaptureClient({ request, prepare, save });
  clients.push(client);
  return { client, actions, request, prepare };
}

it('confirms cleanup only after storage commits, reports the saved image and preserves cleanup preference', async () => {
  const storage = deferred<InspirationAsset>();
  const { client, actions, request } = setup(() => storage.promise);
  const saved = vi.fn();
  client.setOnSaved(saved);
  client.setCleanupDesktop(false);
  await client.checkAvailability();
  await client.start();
  await vi.waitFor(() => expect(actions).toContain('poll'));
  expect(actions).not.toContain('ack');
  storage.resolve(asset);
  await vi.waitFor(() => expect(client.getSnapshot().savedCount).toBe(1));
  await vi.waitFor(() => expect(actions).toContain('ack'));
  expect(request).toHaveBeenCalledWith('start', { cleanupDesktop: false });
  expect(saved).toHaveBeenCalledWith(asset, true);
});

it('stops collection and never acknowledges cleanup when saving fails', async () => {
  const { client, actions } = setup(async () => { throw new Error('存储空间不足'); });
  await client.checkAvailability();
  await client.start();
  await vi.waitFor(() => expect(client.getSnapshot().phase).toBe('error'));
  expect(client.getSnapshot().error).toBe('存储空间不足');
  expect(actions).not.toContain('ack');
  expect(actions).toContain('stop');
});

it('keeps a source file when stop happens during a pending IndexedDB save', async () => {
  const storage = deferred<InspirationAsset>();
  const { client, actions, prepare } = setup(() => storage.promise);
  const saved = vi.fn();
  client.setOnSaved(saved);
  await client.checkAvailability();
  await client.start();
  await vi.waitFor(() => expect(prepare).toHaveBeenCalled());
  const stopping = client.stop();
  storage.resolve(asset);
  await stopping;
  expect(actions).not.toContain('ack');
  expect(saved).toHaveBeenCalledWith(asset, true);
  expect(client.getSnapshot().phase).toBe('idle');
});

it('disables capture in an unsupported environment without trying to start a desktop session', async () => {
  const { client, request } = setup();
  request.mockImplementationOnce(async () => ({ available: false, reason: '仅支持本机 macOS' }));
  await client.checkAvailability();
  await client.start();
  expect(client.getSnapshot().availability).toBe('unavailable');
  expect(request.mock.calls.map(([action]) => action)).toEqual(['status']);
});

it('releases a late start response after the user has already stopped', async () => {
  const { client, request, actions } = setup();
  await client.checkAvailability();
  const starting = deferred<{ token: string }>();
  request.mockImplementationOnce(() => starting.promise);
  const start = client.start();
  const stop = client.stop();
  starting.resolve({ token: 'late-session' });
  await Promise.all([start, stop]);
  expect(actions).not.toContain('poll');
  expect(request).toHaveBeenCalledWith('stop', { token: 'late-session' });
  expect(client.getSnapshot().phase).toBe('idle');
});
