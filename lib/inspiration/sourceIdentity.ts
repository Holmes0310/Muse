import type { LibrarySource } from "./types";

export async function sameDirectory(
  left: FileSystemDirectoryHandle,
  right: FileSystemDirectoryHandle,
): Promise<boolean> {
  if (left === right) return true;
  if (typeof left.isSameEntry !== "function") return false;
  try {
    return await left.isSameEntry(right);
  } catch {
    return false;
  }
}

export async function findMatchingSource(
  handle: FileSystemDirectoryHandle,
  sources: LibrarySource[],
): Promise<LibrarySource | null> {
  for (const source of sources) {
    if (source.directoryHandle && await sameDirectory(source.directoryHandle, handle)) return source;
  }
  return null;
}
