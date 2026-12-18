import { describe, expect, it } from "vitest";
import { isAssetOrganized } from "./organization";
import type { InspirationAsset, LibrarySource } from "./types";

const asset = { organizationConfirmedAt: null } as InspirationAsset;

describe("isAssetOrganized", () => {
  it("treats an asset from an imported local folder as organized", () => {
    const source = { directoryHandle: {} } as LibrarySource;

    expect(isAssetOrganized(asset, source)).toBe(true);
  });

  it("keeps uploads unreviewed until the user confirms organization", () => {
    const source = { kind: "uploads" } as LibrarySource;

    expect(isAssetOrganized(asset, source)).toBe(false);
    expect(isAssetOrganized({ organizationConfirmedAt: "2026-10-03" } as InspirationAsset, source)).toBe(true);
  });
});
