import { describe, expect, it } from "vitest";
import { fingerprintFile } from "./fingerprint";

describe("fingerprintFile", () => {
  it("is stable for the same file and changes with its path", async () => {
    const file = new File(["same-image"], "cover.png", {
      type: "image/png",
      lastModified: 100,
    });

    const first = await fingerprintFile(file, "a/cover.png");
    const second = await fingerprintFile(file, "a/cover.png");
    const moved = await fingerprintFile(file, "b/cover.png");

    expect(first).toBe(second);
    expect(moved).not.toBe(first);
  });
});
