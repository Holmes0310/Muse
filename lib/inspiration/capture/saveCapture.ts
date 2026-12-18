import type { InspirationDb } from '@/lib/inspiration/db';
import { createInspirationRepository } from '@/lib/inspiration/repository';
import type { InspirationAsset } from '@/lib/inspiration/types';

export async function saveCapture(
  db: InspirationDb, file: File, fingerprint: string,
  thumbnail: { blob: Blob; width: number; height: number }, date = new Date(),
) {
  const day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const sourceId = `screenshot-experiment:${day}`;
  const timestamp = date.toISOString();
  const asset: InspirationAsset = {
    id: fingerprint, fingerprint, sourceId, kind: 'image', fileName: file.name,
    relativePath: file.name, mimeType: file.type, fileSize: file.size,
    fileLastModified: file.lastModified, width: thumbnail.width, height: thumbnail.height,
    thumbnailBlob: thumbnail.blob, originalBlob: file, available: true,
    createdAt: timestamp, updatedAt: timestamp, firstViewedAt: null, lastUsedAt: null,
    trashedAt: null, organizationConfirmedAt: null, userTags: [], userDesignTypes: [],
  };
  const repo = createInspirationRepository(db);
  await db.transaction('rw', db.sources, db.assets, db.analyses, async () => {
    if (!(await repo.findSource(sourceId))) await repo.saveSource({
      id: sourceId, displayName: `今日截图 ${day}`, kind: 'uploads', createdAt: timestamp,
      lastScannedAt: null, permissionState: 'granted', removedAt: null,
    });
    await repo.addUploadedAssets(sourceId, [asset], timestamp);
  });
  return asset;
}
