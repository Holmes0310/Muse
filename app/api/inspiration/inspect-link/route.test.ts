import { afterEach, expect, it, vi } from 'vitest';
import { POST } from './route';

const url = 'https://www.behance.net/gallery/254678997/LGrow';
const request = (link = url) => new Request('http://localhost/api/inspiration/inspect-link', { method: 'POST', body: JSON.stringify({ url: link }) }) as Parameters<typeof POST>[0];
afterEach(() => vi.unstubAllGlobals());

it('returns parsed title, description and an allowed cover', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<title>LGrow :: Behance</title><meta property="og:description" content="Fitness design"><meta property="og:image" content="https://mir-s3-cdn-cf.behance.net/test.png">', { headers: { 'content-type': 'text/html' } })));
  const response = await POST(request());
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ title: 'LGrow', description: 'Fitness design', previewImageUrl: 'https://mir-s3-cdn-cf.behance.net/test.png' });
});

it('rejects local addresses without fetching', async () => {
  const fetchMock = vi.fn(); vi.stubGlobal('fetch', fetchMock);
  expect((await POST(request('http://127.0.0.1/secret'))).status).toBe(400);
  expect(fetchMock).not.toHaveBeenCalled();
});

it('does not follow redirects outside permitted project URLs', async () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 302, headers: { location: 'http://127.0.0.1/secret' } }));
  vi.stubGlobal('fetch', fetchMock);
  expect((await POST(request())).status).toBe(502);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it('reports network failure without blaming the vision model', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));
  const response = await POST(request());
  expect(response.status).toBe(502);
  expect((await response.json()).error).toContain('无法连接 Behance');
});

it('rejects an oversized HTML response', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('x'.repeat(4_000_001), { headers: { 'content-type': 'text/html' } })));
  const response = await POST(request());
  expect(response.status).toBe(502);
  expect((await response.json()).error).toContain('页面过大');
});
