// @vitest-environment node
import { expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { isLocalCaptureRequest } from './guard';

it('only accepts enabled, same-origin loopback requests with the capture header', () => {
  const make = (origin = 'http://localhost:3000', host = 'localhost:3000', capture = '1') =>
    new Request('http://localhost:3000/api/experiments/screenshot-capture', {
      method: 'POST', headers: { origin, host, 'x-muse-capture': capture },
    });
  expect(isLocalCaptureRequest(make(), true)).toBe(true);
  expect(isLocalCaptureRequest(make(), false)).toBe(false);
  expect(isLocalCaptureRequest(make('https://evil.example'), true)).toBe(false);
  expect(isLocalCaptureRequest(make('http://localhost:3001'), true)).toBe(false);
  expect(isLocalCaptureRequest(make('http://evil.example', 'evil.example'), true)).toBe(false);
  expect(isLocalCaptureRequest(make(undefined, undefined, ''), true)).toBe(false);
});

it.each(['localhost', '127.0.0.1', '[::1]'])('accepts the local %s URL after Next.js normalizes the request hostname', (host) => {
  const origin = `http://${host}:3000`;
  const request = new NextRequest(`${origin}/api/inspiration/screenshot-capture`, {
    method: 'POST', headers: { origin, host: `${host}:3000`, 'x-muse-capture': '1' },
  });
  expect(isLocalCaptureRequest(request, true)).toBe(true);
});

it('does not accept different origins just because Next.js normalizes both hosts to loopback', () => {
  const request = new NextRequest('http://127.0.0.1:3000/api/inspiration/screenshot-capture', {
    method: 'POST', headers: { origin: 'http://localhost:3000', host: '127.0.0.1:3000', 'x-muse-capture': '1' },
  });
  expect(isLocalCaptureRequest(request, true)).toBe(false);
});
