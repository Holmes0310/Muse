import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { InspirationAsset, LibrarySource } from "@/lib/inspiration/types";
import { InspirationDrawer } from "./InspirationDrawer";

const resolveAssetFile = vi.hoisted(() => vi.fn());
vi.mock("@/lib/inspiration/directory", () => ({ resolveAssetFile }));

describe("InspirationDrawer", () => {
  beforeAll(() => {
    URL.createObjectURL = vi.fn(() => "blob:preview");
    URL.revokeObjectURL = vi.fn();
    window.open = vi.fn();
  });

  it("opens an asset from the source library that owns it", async () => {
    resolveAssetFile.mockResolvedValue(new File(["image"], "image.png", { type: "image/png" }));
    const onOpen = vi.fn();
    const sources = [source("one"), source("two")];
    render(<InspirationDrawer
      open
      items={[{ asset: asset("two"), score: 3, reason: "相关" }]}
      sources={sources}
      onClose={vi.fn()}
      onOpen={onOpen}
      onUse={vi.fn()}
      onIrrelevant={vi.fn()}
    />);

    fireEvent.click(screen.getByRole("button", { name: "查看原图" }));
    await waitFor(() => expect(resolveAssetFile).toHaveBeenCalledWith(sources[1].directoryHandle, "image.png"));
    expect(onOpen).toHaveBeenCalledWith("asset");
  });
});

function source(id: string): LibrarySource {
  return {
    id,
    displayName: id,
    directoryHandle: { kind: "directory", name: id } as FileSystemDirectoryHandle,
    createdAt: "2026-09-02T00:00:00.000Z",
    lastScannedAt: null,
    permissionState: "granted",
    removedAt: null,
  };
}

function asset(sourceId: string): InspirationAsset {
  return {
    id: "asset",
    sourceId,
    fingerprint: "asset",
    relativePath: "image.png",
    fileName: "image.png",
    mimeType: "image/png",
    width: 100,
    height: 100,
    fileSize: 1,
    fileLastModified: 1,
    thumbnailBlob: new Blob(),
    available: true,
    createdAt: "2026-09-02T00:00:00.000Z",
    updatedAt: "2026-09-02T00:00:00.000Z",
    firstViewedAt: null,
    lastUsedAt: null,
    trashedAt: null,
  };
}
