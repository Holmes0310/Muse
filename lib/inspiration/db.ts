import Dexie, { type EntityTable, type Table } from "dexie";
import type {
  AssetAnalysis,
  InspirationAsset,
  LibrarySource,
  RecommendationFeedback,
  SessionReference,
} from "./types";

export type InspirationDb = Dexie & {
  sources: EntityTable<LibrarySource, "id">;
  assets: EntityTable<InspirationAsset, "id">;
  analyses: EntityTable<AssetAnalysis, "assetId">;
  feedback: EntityTable<RecommendationFeedback, "id">;
  sessionReferences: Table<SessionReference, [string, string]>;
};

const DEFAULT_DB_NAME = "muse-inspiration";

export function createInspirationDb(name = DEFAULT_DB_NAME): InspirationDb {
  const db = new Dexie(name) as InspirationDb;
  db.version(1).stores({
    sources: "id, displayName, lastScannedAt",
    assets: "id, sourceId, &fingerprint, relativePath, fileLastModified, available",
    analyses: "assetId, status, analyzedAt",
    feedback: "id, assetId, sessionId, action, createdAt",
    sessionReferences: "[sessionId+assetId], sessionId, assetId, attachedAt",
  });
  db.version(2).stores({
    sources: "id, displayName, lastScannedAt, removedAt",
    assets: "id, sourceId, &fingerprint, relativePath, fileLastModified, available, firstViewedAt, lastUsedAt, trashedAt",
    analyses: "assetId, status, analyzedAt",
    feedback: "id, assetId, sessionId, action, createdAt",
    sessionReferences: "[sessionId+assetId], sessionId, assetId, attachedAt",
  }).upgrade(async (transaction) => {
    await transaction.table("sources").toCollection().modify((source) => {
      source.removedAt ??= null;
    });
    await transaction.table("assets").toCollection().modify((asset) => {
      asset.firstViewedAt ??= null;
      asset.lastUsedAt ??= null;
      asset.trashedAt ??= null;
    });
  });
  db.version(3).stores({
    sources: "id, displayName, lastScannedAt, removedAt",
    assets: "id, sourceId, &fingerprint, relativePath, fileLastModified, available, firstViewedAt, lastUsedAt, trashedAt, kind, organizationConfirmedAt",
    analyses: "assetId, status, analyzedAt",
    feedback: "id, assetId, sessionId, action, createdAt",
    sessionReferences: "[sessionId+assetId], sessionId, assetId, attachedAt",
  }).upgrade(async (transaction) => {
    await transaction.table("assets").toCollection().modify((asset) => {
      asset.kind ??= "image";
      asset.displayName ??= null;
      asset.sourceUrl ??= null;
      asset.linkTitle ??= null;
      asset.linkDescription ??= null;
      asset.previewImageUrl ??= null;
      asset.organizationConfirmedAt ??= null;
      asset.userDesignTypes ??= [];
      asset.userTags ??= [];
    });
  });
  return db;
}

export async function deleteInspirationDb(name = DEFAULT_DB_NAME) {
  await Dexie.delete(name);
}

export const inspirationDb = createInspirationDb();
