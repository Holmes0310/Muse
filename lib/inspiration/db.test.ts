import { afterEach, describe, expect, it } from "vitest";
import Dexie from "dexie";
import { createInspirationDb, deleteInspirationDb } from "./db";
import type { InspirationAsset, LibrarySource } from "./types";

const DB_NAME = "muse-inspiration-db-test";

describe("inspiration database", () => {
  afterEach(async () => {
    await deleteInspirationDb(DB_NAME);
  });

  it("persists a source and its indexed asset", async () => {
    const directoryHandle = { kind: "directory", name: "Designs" } as FileSystemDirectoryHandle;
    const source: LibrarySource = {
      id: "source-1",
      displayName: "Designs",
      directoryHandle,
      createdAt: "2026-09-01T00:00:00.000Z",
      lastScannedAt: null,
      permissionState: "granted",
      removedAt: null,
    };
    const asset: InspirationAsset = {
      id: "asset-1",
      sourceId: source.id,
      fingerprint: "fingerprint-1",
      relativePath: "portfolio/home.png",
      fileName: "home.png",
      mimeType: "image/png",
      width: 1200,
      height: 800,
      fileSize: 128,
      fileLastModified: 1,
      thumbnailBlob: new Blob(["thumb"], { type: "image/webp" }),
      available: true,
      createdAt: "2026-09-01T00:00:00.000Z",
      updatedAt: "2026-09-01T00:00:00.000Z",
      firstViewedAt: null,
      lastUsedAt: null,
      trashedAt: null,
    };

    const db = createInspirationDb(DB_NAME);
    await db.sources.add(source);
    await db.assets.add(asset);

    await expect(db.assets.get(asset.id)).resolves.toMatchObject({
      sourceId: source.id,
      fingerprint: asset.fingerprint,
      relativePath: "portfolio/home.png",
    });
    db.close();
  });

  it("upgrades version 1 records without losing library data", async () => {
    const legacy = new Dexie(DB_NAME);
    legacy.version(1).stores({
      sources: "id, displayName, lastScannedAt",
      assets: "id, sourceId, &fingerprint, relativePath, fileLastModified, available",
      analyses: "assetId, status, analyzedAt",
      feedback: "id, assetId, sessionId, action, createdAt",
      sessionReferences: "[sessionId+assetId], sessionId, assetId, attachedAt",
    });
    await legacy.table("sources").put({
      id: "legacy-source",
      displayName: "旧灵感库",
      directoryHandle: { kind: "directory", name: "Legacy" },
      createdAt: "2026-09-01T00:00:00.000Z",
      lastScannedAt: null,
      permissionState: "granted",
    });
    await legacy.table("assets").put({
      id: "legacy-asset",
      sourceId: "legacy-source",
      fingerprint: "legacy-fingerprint",
      relativePath: "legacy.png",
      fileName: "legacy.png",
      mimeType: "image/png",
      width: 100,
      height: 100,
      fileSize: 1,
      fileLastModified: 1,
      thumbnailBlob: new Blob(),
      available: true,
      createdAt: "2026-09-01T00:00:00.000Z",
      updatedAt: "2026-09-01T00:00:00.000Z",
    });
    legacy.close();

    const upgraded = createInspirationDb(DB_NAME);
    await expect(upgraded.sources.get("legacy-source")).resolves.toMatchObject({
      displayName: "旧灵感库",
      removedAt: null,
    });
    await expect(upgraded.assets.get("legacy-asset")).resolves.toMatchObject({
      firstViewedAt: null,
      lastUsedAt: null,
      trashedAt: null,
    });
    upgraded.close();
  });
});
