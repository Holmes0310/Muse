// @vitest-environment node
import { createServer } from 'node:net';
import { expect, it } from 'vitest';
import { isLoopbackListener } from './localListener';

it.skipIf(process.platform !== 'darwin')('checks actual socket binding, rejecting externally reachable and nonexistent listeners', async () => {
  for (const [address, expected] of [['127.0.0.1', true], ['0.0.0.0', false]] as const) {
    const server = createServer();
    await new Promise<void>((resolve) => server.listen(0, address, resolve));
    const info = server.address();
    if (!info || typeof info === 'string') throw new Error('Missing listener');
    try { expect(await isLoopbackListener(info.port)).toBe(expected); }
    finally { await new Promise<void>((resolve) => server.close(() => resolve())); }
    expect(await isLoopbackListener(info.port)).toBe(false);
  }
});
