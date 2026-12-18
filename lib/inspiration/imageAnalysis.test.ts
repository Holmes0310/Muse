import { afterEach, describe, expect, it, vi } from "vitest";
import type { InspirationAsset } from "./types";
import { analyzeImage } from "./imageAnalysis";

describe("analyzeImage", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("analyzes a saved link without reading an empty image blob", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ visualSummary: "充电运营界面", designTypes: ["后台"], styles: [], colors: [], composition: [], scenarios: [], keywords: [] }) });
    vi.stubGlobal("fetch", fetchMock);
    const result = await analyzeImage({ ...asset(), kind: "link", previewImageUrl: "https://mir-s3-cdn-cf.behance.net/project_modules/1400/a.jpg", linkTitle: "Zaptix", linkDescription: "Charging dashboard" }, "test-key");
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.imageUrl).toContain("behance.net");
    expect(body.context).toContain("Zaptix");
    expect(result).toMatchObject({ status: "ready", assetId: "asset-1", model: "qwen3.6-flash" });
    expect(result.analyzedAt).toBeTruthy();
  });
  it("does not call vision when a link has no visual evidence", async () => {
    const fetchMock = vi.fn(); vi.stubGlobal("fetch", fetchMock);
    await expect(analyzeImage({ ...asset(), kind: "link" }, "test-key")).rejects.toThrow("封面");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("passes the Qwen key and records the Qwen model", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        visualSummary: "移动端首页",
        designTypes: ["移动应用"],
        styles: ["简洁"],
        colors: ["白色"],
        composition: ["单栏"],
        scenarios: ["首页"],
        keywords: ["移动端"],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await analyzeImage(asset(), "qwen-test-key");

    expect(fetchMock).toHaveBeenCalledWith("/api/inspiration/analyze", expect.objectContaining({
      headers: { "Content-Type": "application/json", "x-qwen-api-key": "qwen-test-key" },
    }));
    expect(result.model).toBe("qwen3.6-flash");
  });

  it("uses the generated WebP preview when the original format is not supported", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        visualSummary: "矢量品牌图形",
        designTypes: ["品牌设计"],
        styles: ["几何"],
        colors: ["蓝色"],
        composition: ["居中"],
        scenarios: ["品牌展示"],
        keywords: ["标志"],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);
    const svgAsset = {
      ...asset(),
      mimeType: "image/svg+xml",
      originalBlob: new Blob(["<svg />"], { type: "image/svg+xml" }),
      thumbnailBlob: new Blob(["preview"], { type: "image/webp" }),
    };

    await analyzeImage(svgAsset, "qwen-test-key");

    const init = fetchMock.mock.calls[0][1] as RequestInit;
    const body = JSON.parse(String(init.body));
    expect(body.imageDataUrl).toBe("data:image/webp;base64,cHJldmlldw==");
  });
});

function asset(): InspirationAsset {
  return {
    id: "asset-1",
    sourceId: "uploads",
    fingerprint: "fingerprint",
    relativePath: "screen.png",
    fileName: "screen.png",
    mimeType: "image/png",
    width: 100,
    height: 100,
    fileSize: 5,
    fileLastModified: 1,
    thumbnailBlob: new Blob(["image"], { type: "image/png" }),
    available: true,
    createdAt: "2026-09-06T00:00:00.000Z",
    updatedAt: "2026-09-06T00:00:00.000Z",
    firstViewedAt: null,
    lastUsedAt: null,
    trashedAt: null,
  };
}
