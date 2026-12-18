import { fingerprintFile } from "./fingerprint";
import { createThumbnail } from "./thumbnail";
import type { InspirationAsset } from "./types";

declare global {
  interface Window {
    showDirectoryPicker?: () => Promise<FileSystemDirectoryHandle>;
  }
}

const IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp", "gif", "avif", "svg"]);

export function supportsDirectoryAccess() {
  return typeof window !== "undefined" && typeof window.showDirectoryPicker === "function";
}

export async function scanDirectory(
  handle: FileSystemDirectoryHandle,
  sourceId: string,
  signal?: AbortSignal
) {
  const files = await collectImageFiles(handle);
  const now = new Date().toISOString();
  const assets: InspirationAsset[] = [];

  for (const entry of files) {
    if (signal?.aborted) throw new DOMException("Scan aborted", "AbortError");
    try {
      const file = await entry.handle.getFile();
      const fingerprint = await fingerprintFile(file, entry.relativePath);
      const thumbnail = await createThumbnail(file);
      assets.push({
        id: fingerprint,
        sourceId,
        fingerprint,
        relativePath: entry.relativePath,
        fileName: file.name,
        mimeType: file.type || mimeFromName(file.name),
        width: thumbnail.width,
        height: thumbnail.height,
        fileSize: file.size,
        fileLastModified: file.lastModified,
        thumbnailBlob: thumbnail.blob,
      available: true,
      createdAt: now,
      updatedAt: now,
      firstViewedAt: null,
      lastUsedAt: null,
      trashedAt: null,
    });
    } catch {
      // A single unreadable or invalid image must not stop the full scan.
    }
  }
  return assets;
}

async function collectImageFiles(
  directory: FileSystemDirectoryHandle,
  prefix = ""
): Promise<Array<{ handle: FileSystemFileHandle; relativePath: string }>> {
  const result: Array<{ handle: FileSystemFileHandle; relativePath: string }> = [];
  const entries = (directory as unknown as {
    entries(): AsyncIterableIterator<[string, FileSystemHandle]>;
  }).entries();
  for await (const [name, entry] of entries) {
    const path = prefix ? `${prefix}/${name}` : name;
    if (entry.kind === "directory") {
      result.push(...(await collectImageFiles(entry as FileSystemDirectoryHandle, path)));
    } else if (isImageName(name)) {
      result.push({ handle: entry as FileSystemFileHandle, relativePath: path });
    }
  }
  return result.sort((a, b) => a.relativePath.localeCompare(b.relativePath));
}

export async function resolveAssetFile(source: FileSystemDirectoryHandle, relativePath: string) {
  const parts = relativePath.split("/").filter(Boolean);
  let directory = source;
  for (const part of parts.slice(0, -1)) {
    directory = await directory.getDirectoryHandle(part);
  }
  return (await directory.getFileHandle(parts.at(-1)!)).getFile();
}

function isImageName(name: string) {
  return IMAGE_EXTENSIONS.has(name.split(".").pop()?.toLowerCase() ?? "");
}

function mimeFromName(name: string) {
  const extension = name.split(".").pop()?.toLowerCase();
  if (extension === "jpg" || extension === "jpeg") return "image/jpeg";
  if (extension === "svg") return "image/svg+xml";
  return `image/${extension || "png"}`;
}
