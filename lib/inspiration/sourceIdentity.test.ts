import { describe, expect, it, vi } from "vitest";
import { findMatchingSource, sameDirectory } from "./sourceIdentity";
import type { LibrarySource } from "./types";

describe("directory source identity", () => {
  it("uses the browser directory identity API when available", async () => {
    const isSameEntry = vi.fn().mockResolvedValue(true);
    const existing = directory("Designs", isSameEntry);

    await expect(sameDirectory(existing, directory("Copy"))).resolves.toBe(true);
    expect(isSameEntry).toHaveBeenCalledOnce();
  });

  it("does not equate separate handles only because their names match", async () => {
    await expect(sameDirectory(directory("Designs"), directory("Designs"))).resolves.toBe(false);
  });

  it("finds the source already bound to a selected directory", async () => {
    const selected = directory("Selected");
    const sources = [source("one", directory("One")), source("two", selected)];

    await expect(findMatchingSource(selected, sources)).resolves.toMatchObject({ id: "two" });
  });
});

function directory(name: string, isSameEntry?: (other: FileSystemHandle) => Promise<boolean>) {
  return { kind: "directory", name, ...(isSameEntry ? { isSameEntry } : {}) } as FileSystemDirectoryHandle;
}

function source(id: string, directoryHandle: FileSystemDirectoryHandle): LibrarySource {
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
