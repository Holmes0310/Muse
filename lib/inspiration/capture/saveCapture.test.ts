// @vitest-environment node
import { afterEach, expect, it } from 'vitest';
import { createInspirationDb } from '@/lib/inspiration/db';
import { createInspirationRepository } from '@/lib/inspiration/repository';
import { saveCapture } from './saveCapture';

const db = createInspirationDb('muse-capture-test');
afterEach(async () => { await db.delete(); });

it('saves an original copy as unreviewed without AI, and retries do not reset manual edits', async () => {
  const file = new File(['image-bytes'], 'Screenshot 2026-10-16.png', { type: 'image/png', lastModified: 1792100000000 });
  const thumbnail = { blob: new Blob(['thumb']), width: 100, height: 80 };
  const asset = await saveCapture(db, file, 'fixture-hash', thumbnail, new Date(2026, 9, 16, 10));
  const repo = createInspirationRepository(db);
  expect((await repo.listAssetsForView({ kind: 'system', view: 'unreviewed' })).map((a) => a.id)).toEqual([asset.id]);
  expect((await db.assets.get(asset.id))?.originalBlob?.size).toBe(11);
  expect((await repo.listAnalyses()).map((a) => a.status)).toEqual(['pending']);
  expect((await repo.listSources()).map((s) => s.displayName)).toEqual(['今日截图 2026-10-16']);
  await repo.patchAsset(asset.id, { displayName: '用户命名', organizationConfirmedAt: '2026-10-16T03:00:00Z' });
  await saveCapture(db, file, 'fixture-hash', thumbnail, new Date(2026, 9, 17, 10));
  expect(await db.assets.count()).toBe(1);
  expect((await db.assets.get(asset.id))?.displayName).toBe('用户命名');
  expect(await repo.listAssetsForView({ kind: 'system', view: 'unreviewed' })).toEqual([]);
});
