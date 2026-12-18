import { afterEach, describe, expect, it } from "vitest";
import { createInspirationDb, deleteInspirationDb } from "./db";
import { createInspirationRepository } from "./repository";
import type { InspirationAsset } from "./types";

const DB_NAME = "muse-inspiration-repository-test";

describe("inspiration repository", () => {
  it("keeps a moved asset in its chosen library after rescanning its original folder", async () => {
    const db = createInspirationDb(DB_NAME);
    const repository = createInspirationRepository(db);
    await db.assets.put(fixture("moved", "pet.png"));
    await repository.moveAsset("moved", "pets");
    await repository.applyScan("source", [fixture("moved", "pet.png")], "2026-10-04");
    expect((await db.assets.get("moved"))?.sourceId).toBe("pets");
    expect(await db.assets.count()).toBe(1);
    db.close();
  });
  afterEach(() => deleteInspirationDb(DB_NAME));

  it("applies a scan and marks missing assets unavailable", async () => {
    const db = createInspirationDb(DB_NAME);
    const repository = createInspirationRepository(db);
    const first = fixture("first", "first.png");
    const second = fixture("second", "second.png");

    await repository.applyScan("source", [first, second], "2026-09-01T00:00:00.000Z");
    await repository.applyScan("source", [first], "2026-09-01T01:00:00.000Z");

    await expect(db.assets.get("second")).resolves.toMatchObject({ available: false });
    await expect(repository.listAssets()).resolves.toEqual([expect.objectContaining({ id: "first" })]);
    db.close();
  });

  it("returns assets for system and named-library views", async () => {
    const db = createInspirationDb(DB_NAME);
    const repository = createInspirationRepository(db);
    await db.sources.bulkPut([
      source("source-a", null),
      source("source-b", null),
      source("removed", "2026-09-02T03:00:00.000Z"),
    ]);
    await db.assets.bulkPut([
      fixture("fresh", "fresh.png", { sourceId: "source-a" }),
      fixture("older", "older.png", { sourceId: "source-a", firstViewedAt: "2026-09-02T01:00:00.000Z", lastUsedAt: "2026-09-02T01:00:00.000Z" }),
      fixture("recent", "recent.png", { sourceId: "source-b", firstViewedAt: "2026-09-02T02:00:00.000Z", lastUsedAt: "2026-09-02T02:00:00.000Z" }),
      fixture("trashed", "trashed.png", { sourceId: "source-b", trashedAt: "2026-09-02T03:00:00.000Z" }),
      fixture("removed-asset", "removed.png", { sourceId: "removed" }),
    ]);

    await expect(repository.listAssetsForView({ kind: "system", view: "all" }))
      .resolves.toEqual(expect.arrayContaining([expect.objectContaining({ id: "fresh" }), expect.objectContaining({ id: "older" }), expect.objectContaining({ id: "recent" })]));
    await expect(repository.listAssetsForView({ kind: "system", view: "unreviewed" }))
      .resolves.toEqual(expect.arrayContaining([expect.objectContaining({ id: "fresh" }), expect.objectContaining({ id: "older" }), expect.objectContaining({ id: "recent" })]));
    await expect(repository.listAssetsForView({ kind: "system", view: "recent" }))
      .resolves.toEqual([expect.objectContaining({ id: "recent" }), expect.objectContaining({ id: "older" })]);
    await expect(repository.listAssetsForView({ kind: "system", view: "trash" }))
      .resolves.toEqual([expect.objectContaining({ id: "trashed" })]);
    await expect(repository.listAssetsForView({ kind: "library", sourceId: "source-b" }))
      .resolves.toEqual([expect.objectContaining({ id: "recent" })]);
    db.close();
  });

  it("marks first view once and updates recent usage", async () => {
    const db = createInspirationDb(DB_NAME);
    const repository = createInspirationRepository(db);
    await db.assets.put(fixture("asset", "asset.png"));

    await repository.markAssetUsed("asset", "2026-09-02T01:00:00.000Z");
    await repository.markAssetUsed("asset", "2026-09-02T02:00:00.000Z");

    await expect(db.assets.get("asset")).resolves.toMatchObject({
      firstViewedAt: "2026-09-02T01:00:00.000Z",
      lastUsedAt: "2026-09-02T02:00:00.000Z",
    });
    db.close();
  });

  it("persists user organization without replacing the original filename", async () => {
    const db = createInspirationDb(DB_NAME);
    const repository = createInspirationRepository(db);
    await db.assets.put(fixture("asset", "random-8f3.png"));

    await repository.updateAssetOrganization("asset", {
      displayName: "蓝白品牌界面",
      userDesignTypes: ["品牌设计"],
      userTags: ["蓝色", "几何"],
      organizationConfirmedAt: "2026-09-12T01:00:00.000Z",
    });

    await expect(db.assets.get("asset")).resolves.toMatchObject({
      fileName: "random-8f3.png",
      displayName: "蓝白品牌界面",
      userDesignTypes: ["品牌设计"],
      userTags: ["蓝色", "几何"],
      organizationConfirmedAt: "2026-09-12T01:00:00.000Z",
    });
    db.close();
  });

  it("does not let late AI naming replace a user's name", async () => {
    const db = createInspirationDb(DB_NAME); const repository = createInspirationRepository(db);
    await db.assets.put(fixture('late', 'random.png', { displayName: '人工名称' }));
    await repository.applySuggestedName('late', 'AI 名称');
    expect((await db.assets.get('late'))?.displayName).toBe('人工名称');
    db.close();
  });

  it.each(['scan', 'upload'])("preserves organization and analysis after repeated %s", async (mode) => {
    const db = createInspirationDb(DB_NAME);
    const repository = createInspirationRepository(db);
    const initial = fixture('kept', 'original.png');
    await db.sources.put(source('source', null));
    await repository.addUploadedAssets('source', [initial], initial.createdAt);
    const confirmed = { displayName: '人工名称', userTags: ['蓝色'], userDesignTypes: ['品牌'], organizationConfirmedAt: initial.createdAt };
    await repository.updateAssetOrganization('kept', confirmed);
    await repository.markAssetUsed('kept', initial.createdAt);
    await db.analyses.update('kept', { status: 'ready', visualSummary: '已分析内容' });
    if (mode === 'scan') await repository.applyScan('source', [initial], initial.updatedAt);
    else await repository.addUploadedAssets('source', [initial], initial.updatedAt);
    expect(await db.assets.get('kept')).toMatchObject({ ...confirmed, firstViewedAt: initial.createdAt });
    expect(await db.analyses.get('kept')).toMatchObject({ status: 'ready', visualSummary: '已分析内容' });
    expect(await repository.listAssetsForView({ kind: 'system', view: 'unreviewed' })).toEqual([]);
    db.close();
  });

  it("keeps reviewed metadata when a link is saved again", async () => {
    const db = createInspirationDb(DB_NAME); const repository = createInspirationRepository(db);
    const original = fixture('saved', 'Behance', { kind: 'link', sourceUrl: 'https://www.behance.net/gallery/42/Old?tracking_source=feed', displayName: '保留名称', userTags: ['蓝色'] });
    await db.assets.put(original);
    const returned = await repository.saveLinkAsset(fixture('new', 'Behance', { kind: 'link', sourceUrl: 'https://www.behance.net/gallery/42' }));
    expect(returned.id).toBe('saved');
    expect(await db.assets.count()).toBe(1);
    expect(returned.userTags).toEqual(['蓝色']);
    db.close();
  });
});

function fixture(id: string, fileName: string, overrides: Partial<InspirationAsset> = {}): InspirationAsset {
  return {
    id,
    sourceId: "source",
    kind: "image",
    fingerprint: id,
    relativePath: fileName,
    fileName,
    displayName: null,
    sourceUrl: null,
    linkTitle: null,
    linkDescription: null,
    organizationConfirmedAt: null,
    userDesignTypes: [],
    userTags: [],
    mimeType: "image/png",
    width: 100,
    height: 100,
    fileSize: 1,
    fileLastModified: 1,
    thumbnailBlob: new Blob(),
    available: true,
    createdAt: "2026-09-01T00:00:00.000Z",
    updatedAt: "2026-09-01T00:00:00.000Z",
    firstViewedAt: null,
    lastUsedAt: null,
    trashedAt: null,
    ...overrides,
  };
}

function source(id: string, removedAt: string | null) {
  return {
    id,
    displayName: id,
    kind: "uploads" as const,
    createdAt: "2026-09-01T00:00:00.000Z",
    lastScannedAt: null,
    permissionState: "granted" as PermissionState,
    removedAt,
  };
}
