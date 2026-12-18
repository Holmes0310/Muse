// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { isLoopbackListener } from '@/lib/inspiration/capture/localListener';
import { POST } from './route';

vi.mock('@/lib/inspiration/capture/localListener', () => ({ isLoopbackListener: vi.fn() }));
beforeEach(() => { vi.mocked(isLoopbackListener).mockResolvedValue(true); });
afterEach(() => vi.unstubAllEnvs());
const request = (body: string, origin = 'http://localhost:3000') => new Request('http://localhost:3000/api/inspiration/screenshot-capture', {
  method: 'POST', headers: { origin, host: 'localhost:3000', 'x-muse-capture': '1' }, body,
});

it('offers capture on local macOS in production without the experimental environment flag', async () => {
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('MUSE_CAPTURE_EXPERIMENT', '');
  vi.stubEnv('MUSE_DESKTOP_CAPTURE', '');
  const response = await POST(request('{"action":"status"}'));
  expect(response.status).toBe(200);
  expect((await response.json()).available).toBe(process.platform === 'darwin');
});

it('rejects a cross-origin caller before exposing the capture service', async () => {
  const response = await POST(request('{"action":"start"}', 'https://other.example'));
  expect(response.status).toBe(403);
});

it('disables capture when the server is not actually listening only on loopback', async () => {
  vi.mocked(isLoopbackListener).mockResolvedValue(false);
  const response = await POST(request('{"action":"status"}'));
  expect((await response.json()).available).toBe(false);
});

it('rejects oversized requests without starting a screenshot session', async () => {
  const response = await POST(request(' '.repeat(4097)));
  expect(response.status).toBe(400);
});
