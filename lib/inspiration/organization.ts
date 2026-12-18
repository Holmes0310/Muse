import type { InspirationAsset, LibrarySource } from "./types";

export function isAssetOrganized(asset: InspirationAsset, source?: LibrarySource | null) {
  return Boolean(asset.organizationConfirmedAt || source?.kind === "folder" || source?.directoryHandle);
}
