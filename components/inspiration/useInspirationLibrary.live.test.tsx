import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { inspirationDb } from '@/lib/inspiration/db';
import { saveCapture } from '@/lib/inspiration/capture/saveCapture';
import { useInspirationLibrary } from './useInspirationLibrary';

beforeEach(async () => {
  await inspirationDb.delete();
  await inspirationDb.open();
  await inspirationDb.sources.put({ id: 'seed', displayName: '已有素材库', kind: 'uploads', createdAt: '2026-10-17T00:00:00Z', lastScannedAt: null, removedAt: null, permissionState: 'granted' });
});
afterEach(async () => { await inspirationDb.delete(); });

it('shows a screenshot saved by another part of Muse without remounting or refreshing the library', async () => {
  const { result } = renderHook(() => useInspirationLibrary());
  await waitFor(() => expect(result.current.sources).toHaveLength(1));
  await act(async () => {
    await saveCapture(inspirationDb,
      new File(['image'], 'Screenshot live.png', { type: 'image/png' }), 'live-capture',
      { blob: new Blob(['thumbnail']), width: 100, height: 80 }, new Date(2026, 9, 17));
  });
  await waitFor(() => expect(result.current.visibleAssets.map((asset) => asset.fileName)).toEqual(['Screenshot live.png']));
  expect(result.current.viewCounts.unreviewed).toBe(1);
  expect(result.current.sources.map((source) => source.displayName)).toContain('今日截图 2026-10-17');
});
