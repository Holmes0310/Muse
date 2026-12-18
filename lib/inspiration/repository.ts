import type { InspirationDb } from "./db";
import { normalizeLink } from './linkUrls';
import type {
  AssetAnalysis,
  InspirationAsset,
  LibrarySource,
  RecommendationFeedback,
  SessionReference,
  LibrarySelection,
} from "./types";
import { isAssetOrganized } from "./organization";

export function createInspirationRepository(db: InspirationDb) {
  return {
    async listSources() {
      return db.sources.toArray();
    },
    async listActiveSources() {
      return (await db.sources.toArray()).filter((source) => source.removedAt === null || source.removedAt === undefined);
    },
    async findSource(id: string) {
      return db.sources.get(id);
    },
    async saveSource(source: LibrarySource) {
      await db.sources.put(source);
    },
    async saveAsset(asset: InspirationAsset) {
      await db.assets.put(asset);
    },
    async saveLinkAsset(asset: InspirationAsset) {
      return db.transaction('rw', db.assets, async () => {
        const existing = (await db.assets.toArray()).find((item) => {
          if (!item.sourceUrl) return false;
          try { return normalizeLink(item.sourceUrl) === normalizeLink(asset.sourceUrl!); } catch { return false; }
        });
        if (existing) return existing;
        await db.assets.put(asset);
        return asset;
      });
    },
    async patchAsset(id: string, patch: Partial<InspirationAsset>) {
      await db.assets.update(id, patch);
    },
    async moveAsset(assetId: string, sourceId: string) {
      await db.assets.update(assetId, { sourceId, updatedAt: new Date().toISOString() });
    },
    async applySuggestedName(id: string, suggestedName: string) {
      await db.transaction('rw', db.assets, async () => {
        const current = await db.assets.get(id);
        if (current && !current.displayName) await db.assets.update(id, { displayName: suggestedName });
      });
    },
    async renameSource(id: string, displayName: string) {
      await db.sources.update(id, { displayName });
    },
    async removeSource(id: string, removedAt: string) {
      await db.sources.update(id, { removedAt });
    },
    async restoreSource(id: string) {
      await db.sources.update(id, { removedAt: null });
    },
    async listAssets() {
      return (await db.assets.toArray()).filter((asset) => asset.available);
    },
    async listAssetsForView(selection: LibrarySelection) {
      const [sources, assets] = await Promise.all([db.sources.toArray(), db.assets.toArray()]);
      const activeSourceIds = new Set(
        sources
          .filter((source) => source.removedAt === null || source.removedAt === undefined)
          .map((source) => source.id),
      );
      const sourceMap = new Map(sources.map((source) => [source.id, source]));
      const active = assets.filter((asset) => asset.available && activeSourceIds.has(asset.sourceId));
      if (selection.kind === "library") {
        return active.filter((asset) => asset.sourceId === selection.sourceId && !asset.trashedAt);
      }
      if (selection.view === "trash") {
        return active.filter((asset) => Boolean(asset.trashedAt));
      }
      const visible = active.filter((asset) => !asset.trashedAt);
      if (selection.view === "unreviewed") {
        return visible.filter((asset) => !isAssetOrganized(asset, sourceMap.get(asset.sourceId)));
      }
      if (selection.view === "recent") {
        return visible
          .filter((asset) => Boolean(asset.lastUsedAt))
          .sort((left, right) => right.lastUsedAt!.localeCompare(left.lastUsedAt!));
      }
      return visible;
    },
    async markAssetUsed(assetId: string, usedAt: string) {
      await db.transaction("rw", db.assets, async () => {
        const asset = await db.assets.get(assetId);
        if (!asset) return;
        await db.assets.put({
          ...asset,
          firstViewedAt: asset.firstViewedAt ?? usedAt,
          lastUsedAt: usedAt,
        });
      });
    },
    async updateAssetOrganization(assetId: string, patch: Pick<InspirationAsset, "displayName" | "userDesignTypes" | "userTags" | "organizationConfirmedAt">) {
      await db.assets.update(assetId, patch);
    },
    async trashAsset(assetId: string, trashedAt: string) {
      await db.assets.update(assetId, { trashedAt });
    },
    async restoreAsset(assetId: string) {
      await db.assets.update(assetId, { trashedAt: null });
    },
    async purgeAssetIndex(assetId: string) {
      await db.transaction("rw", db.assets, db.analyses, async () => {
        await db.assets.delete(assetId);
        await db.analyses.delete(assetId);
      });
    },
    async listAnalyses() {
      return db.analyses.toArray();
    },
    async saveAnalysis(analysis: AssetAnalysis) {
      await db.analyses.put(analysis);
    },
    async listFeedback(sessionId?: string) {
      return sessionId
        ? db.feedback.where("sessionId").equals(sessionId).toArray()
        : db.feedback.toArray();
    },
    async saveFeedback(feedback: RecommendationFeedback) {
      await db.feedback.put(feedback);
    },
    async attachSessionReference(reference: SessionReference) {
      await db.sessionReferences.put(reference);
    },
    async applyScan(sourceId: string, scannedAssets: InspirationAsset[], scannedAt: string) {
      return db.transaction("rw", db.assets, db.analyses, db.sources, async () => {
        const existing = await db.assets.where("sourceId").equals(sourceId).toArray();
        const scannedIds = new Set(scannedAssets.map((asset) => asset.id));
        const missing = existing.filter((asset) => !scannedIds.has(asset.id));
        const scannedExisting = await db.assets.bulkGet(scannedAssets.map((asset) => asset.id));
        const existingById = new Map(scannedExisting.filter((asset): asset is InspirationAsset => Boolean(asset)).map((asset) => [asset.id, asset]));
        const existingAnalyses = new Set((await db.analyses.bulkGet(scannedAssets.map((asset) => asset.id))).filter(Boolean).map((analysis) => analysis!.assetId));

        if (scannedAssets.length) {
          const normalizedAssets = scannedAssets.map((asset) => ({
            ...preserveAssetEdits(asset, existingById.get(asset.id)),
          }));
          await db.assets.bulkPut(normalizedAssets);
        }
        if (missing.length) {
          await db.assets.bulkPut(
            missing.map((asset) => ({ ...asset, available: false, updatedAt: scannedAt }))
          );
        }

        const analyses: AssetAnalysis[] = scannedAssets.filter((asset) => !existingAnalyses.has(asset.id)).map((asset) => ({
          assetId: asset.id,
          status: "pending",
          visualSummary: "",
          designTypes: [],
          styles: [],
          colors: [],
          composition: [],
          scenarios: [],
          keywords: tokensFromPath(asset.relativePath),
          model: "local-metadata",
          analyzedAt: scannedAt,
          errorSummary: null,
        }));
        if (analyses.length) await db.analyses.bulkPut(analyses);

        const source = await db.sources.get(sourceId);
        if (source) await db.sources.put({ ...source, lastScannedAt: scannedAt });
        return { addedOrUpdated: scannedAssets.length, unavailable: missing.length };
      });
    },
    async addUploadedAssets(sourceId: string, uploadedAssets: InspirationAsset[], uploadedAt: string) {
      return db.transaction("rw", db.assets, db.analyses, db.sources, async () => {
        if (uploadedAssets.length) {
          const existing = await db.assets.bulkGet(uploadedAssets.map((asset) => asset.id));
          const existingAnalyses = await db.analyses.bulkGet(uploadedAssets.map((asset) => asset.id));
          await db.assets.bulkPut(uploadedAssets.map((asset, index) => preserveAssetEdits(asset, existing[index])));
          await db.analyses.bulkPut(uploadedAssets.filter((_, index) => !existingAnalyses[index]).map((asset) => ({
            assetId: asset.id,
            status: "pending" as const,
            visualSummary: "",
            designTypes: [],
            styles: [],
            colors: [],
            composition: [],
            scenarios: [],
            keywords: tokensFromPath(asset.relativePath),
            model: "local-metadata",
            analyzedAt: uploadedAt,
            errorSummary: null,
          })));
        }
        const source = await db.sources.get(sourceId);
        if (source) await db.sources.put({ ...source, lastScannedAt: uploadedAt });
        return { addedOrUpdated: uploadedAssets.length };
      });
    },
  };
}

function preserveAssetEdits(incoming: InspirationAsset, existing?: InspirationAsset): InspirationAsset {
  if (!existing) return incoming;
  return {
    ...incoming,
    sourceId: existing.sourceId,
    originalBlob: existing.originalBlob ?? incoming.originalBlob,
    displayName: existing.displayName,
    userDesignTypes: existing.userDesignTypes,
    userTags: existing.userTags,
    organizationConfirmedAt: existing.organizationConfirmedAt,
    firstViewedAt: existing.firstViewedAt,
    lastUsedAt: existing.lastUsedAt,
    trashedAt: existing.trashedAt,
    createdAt: existing.createdAt,
  };
}

function tokensFromPath(path: string) {
  return path
    .replace(/\.[^.]+$/, "")
    .split(/[\s/_-]+/)
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean);
}

export type InspirationRepository = ReturnType<typeof createInspirationRepository>;
