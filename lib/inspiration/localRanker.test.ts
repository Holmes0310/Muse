import { describe, expect, it } from "vitest";
import { rankLocalAssets } from "./localRanker";
import type { InspirationAsset } from "./types";

function asset(id: string, fileName: string, relativePath: string): InspirationAsset {
  return {
    id,
    sourceId: "source",
    fingerprint: id,
    relativePath,
    fileName,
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
  };
}

describe("rankLocalAssets", () => {
  it('finds confirmed link tags and excludes trashed assets', () => {
    const reference = { ...asset('link', 'random', ''), kind: 'link' as const, displayName: '品牌参考', userDesignTypes: ['品牌'], userTags: ['蓝色'], organizationConfirmedAt: '2026-09-13' };
    const results = rankLocalAssets({ query: '我想做蓝色品牌', assets: [reference, { ...reference, id: 'trash', trashedAt: 'today' }], analyses: new Map(), irrelevantAssetIds: new Set() });
    expect(results.map((item) => item.asset.id)).toEqual(['link']);
    expect(results[0].reason).toContain('蓝色');
    expect(results[0].reason).toContain('用户确认');
  });
  it("returns only relevant available assets and honors irrelevant feedback", () => {
    const results = rankLocalAssets({
      query: "portfolio dark homepage",
      assets: [
        asset("best", "dark-homepage.png", "portfolio/dark-homepage.png"),
        asset("other", "poster.png", "festival/poster.png"),
      ],
      analyses: new Map(),
      irrelevantAssetIds: new Set(["other"]),
      limit: 6,
    });

    expect(results.map((item) => item.asset.id)).toEqual(["best"]);
    expect(results[0].reason).toContain("文件名或文件夹");
  });

  it("matches Chinese design terms inside a natural-language request", () => {
    const results = rankLocalAssets({
      query: "我想设计一张中秋海报",
      assets: [asset("festival", "中秋海报.png", "节日/中秋海报.png")],
      analyses: new Map(),
      irrelevantAssetIds: new Set(),
    });

    expect(results[0]?.asset.id).toBe("festival");
  });
  it("does not recommend assets matched only by generic product words", () => {
    const results = rankLocalAssets({
      query: "我想设计一款医疗问诊产品",
      assets: [asset("pet", "宠物护理应用.png", "宠物品牌/宠物护理应用.png")],
      analyses: new Map(),
      irrelevantAssetIds: new Set(),
    });
    expect(results).toEqual([]);
  });
});
