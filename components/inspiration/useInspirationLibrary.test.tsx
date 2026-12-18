import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LibrarySource } from "@/lib/inspiration/types";

const mocks = vi.hoisted(() => ({
  listActiveSources: vi.fn(),
  listAssets: vi.fn(),
  listAnalyses: vi.fn(),
  listAssetsForView: vi.fn(),
  saveSource: vi.fn(),
  applyScan: vi.fn(),
  addUploadedAssets: vi.fn(),
  createThumbnail: vi.fn(),
  fingerprintFile: vi.fn(),
  saveLinkAsset: vi.fn(),
  saveAnalysis: vi.fn(),
  patchAsset: vi.fn(),
  applySuggestedName: vi.fn(),
}));

vi.mock("@/lib/inspiration/db", () => ({ inspirationDb: {} }));
vi.mock("@/lib/inspiration/repository", () => ({
  createInspirationRepository: () => mocks,
}));
vi.mock("@/lib/inspiration/directory", () => ({
  supportsDirectoryAccess: () => true,
  scanDirectory: vi.fn().mockResolvedValue([]),
}));
vi.mock("@/lib/inspiration/thumbnail", () => ({
  createThumbnail: mocks.createThumbnail,
}));
vi.mock("@/lib/inspiration/fingerprint", () => ({
  fingerprintFile: mocks.fingerprintFile,
}));

import { useInspirationLibrary } from "./useInspirationLibrary";

describe("useInspirationLibrary", () => {
  afterEach(() => vi.unstubAllGlobals());
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listActiveSources.mockResolvedValue([source("one"), source("two")]);
    mocks.listAssets.mockResolvedValue([]);
    mocks.listAnalyses.mockResolvedValue([]);
    mocks.listAssetsForView.mockResolvedValue([]);
    mocks.saveSource.mockResolvedValue(undefined);
    mocks.applyScan.mockResolvedValue({ addedOrUpdated: 0, unavailable: 0 });
    mocks.addUploadedAssets.mockResolvedValue({ addedOrUpdated: 0 });
    mocks.createThumbnail.mockResolvedValue({ blob: new Blob(["thumbnail"], { type: "image/png" }), width: 640, height: 480 });
    mocks.fingerprintFile.mockResolvedValue("uploaded-fingerprint");
    mocks.saveAnalysis.mockResolvedValue(undefined);
    mocks.patchAsset.mockResolvedValue(undefined);
    mocks.saveLinkAsset.mockImplementation(async (asset) => { mocks.listAssets.mockResolvedValue([asset]); return asset; });
    vi.spyOn(crypto, "randomUUID").mockReturnValue("new-source");
  });

  it("hydrates every active source and defaults to all inspirations", async () => {
    const { result } = renderHook(() => useInspirationLibrary());

    await waitFor(() => expect(result.current.sources).toHaveLength(2));
    expect(result.current.selection).toEqual({ kind: "system", view: "all" });
  });

  it('makes an interrupted analysis retryable after reloading', async () => {
    mocks.listAnalyses.mockResolvedValue([{ assetId: 'interrupted', status: 'processing' }]);
    const { result } = renderHook(() => useInspirationLibrary());
    await waitFor(() => expect(result.current.analyses[0]).toMatchObject({ status: 'failed', errorSummary: expect.stringContaining('中断') }));
    expect(result.current.analyzingAssetIds.size).toBe(0);
  });

  it('saves a link without depending on website availability', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, json: async () => ({ error: '读取超时' }) }));
    const { result } = renderHook(() => useInspirationLibrary());
    await waitFor(() => expect(result.current.sources).toHaveLength(2));
    await act(async () => { await result.current.saveLink('https://www.behance.net/gallery/42/Test?tracking_source=feed'); });
    expect(result.current.assets[0].sourceUrl).toBe('https://www.behance.net/gallery/42');
    expect(result.current.analyses).toEqual([]);
    expect(result.current.analyzingAssetIds.size).toBe(0);
  });
  it('does not call analysis when a link is saved', async () => {
    localStorage.clear();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ title: 'Test', description: 'Design', previewImageUrl: null }) }));
    const { result } = renderHook(() => useInspirationLibrary());
    await waitFor(() => expect(result.current.sources).toHaveLength(2));
    await act(async () => { await result.current.saveLink('https://www.behance.net/gallery/42'); });
    expect(result.current.analyses).toEqual([]);
    expect(result.current.analyzingAssetIds.size).toBe(0);
  });

  it("creates, selects, and starts scanning a named local library", async () => {
    const { result } = renderHook(() => useInspirationLibrary());
    await waitFor(() => expect(result.current.sources).toHaveLength(2));
    const handle = directory("Folder");

    await act(async () => {
      await result.current.createLibrary("  品牌设计  ", handle);
    });

    expect(mocks.saveSource).toHaveBeenCalledWith(expect.objectContaining({
      id: "new-source",
      displayName: "品牌设计",
      directoryHandle: handle,
      removedAt: null,
    }));
    expect(result.current.selection).toEqual({ kind: "library", sourceId: "new-source" });
    expect(mocks.applyScan).toHaveBeenCalledWith("new-source", [], expect.any(String));
  });

  it("rejects a directory already connected to another library", async () => {
    const duplicate = directory("Existing");
    mocks.listActiveSources.mockResolvedValue([source("existing", duplicate)]);
    const { result } = renderHook(() => useInspirationLibrary());
    await waitFor(() => expect(result.current.sources).toHaveLength(1));

    let outcome: Awaited<ReturnType<typeof result.current.createLibrary>> | undefined;
    await act(async () => {
      outcome = await result.current.createLibrary("重复库", duplicate);
    });

    expect(outcome).toEqual({ ok: false, reason: "duplicate", sourceId: "existing" });
    expect(mocks.saveSource).not.toHaveBeenCalled();
  });

  it("imports supported image files into the persistent upload library", async () => {
    const { result } = renderHook(() => useInspirationLibrary());
    await waitFor(() => expect(result.current.sources).toHaveLength(2));
    const file = new File(["image"], "reference.png", { type: "image/png", lastModified: 1 });

    await act(async () => {
      await result.current.uploadImages([file]);
    });

    expect(mocks.saveSource).toHaveBeenCalledWith(expect.objectContaining({
      id: "uploaded-images",
      displayName: "我的上传",
      kind: "uploads",
    }));
    expect(mocks.addUploadedAssets).toHaveBeenCalledWith("uploaded-images", [expect.objectContaining({
      id: "uploaded-fingerprint",
      originalBlob: file,
      thumbnailBlob: expect.any(Blob),
    })], expect.any(String));
    expect(result.current.selection).toEqual({ kind: "library", sourceId: "uploaded-images" });
  });

  it("rejects files that are not images", async () => {
    const { result } = renderHook(() => useInspirationLibrary());
    await waitFor(() => expect(result.current.sources).toHaveLength(2));

    await act(async () => {
      await result.current.uploadImages([new File(["text"], "notes.txt", { type: "text/plain" })]);
    });

    expect(mocks.saveSource).not.toHaveBeenCalled();
    expect(mocks.addUploadedAssets).not.toHaveBeenCalled();
    expect(result.current.error).toBe("请选择 PNG、JPG、WebP、GIF、AVIF 或 SVG 图片");
  });
});

function directory(name: string) {
  return { kind: "directory", name } as FileSystemDirectoryHandle;
}

function source(id: string, directoryHandle = directory(id)): LibrarySource {
  return {
    id,
    displayName: id,
    directoryHandle,
    createdAt: "2026-09-02T00:00:00.000Z",
    lastScannedAt: null,
    permissionState: "granted",
    removedAt: null,
  };
}
