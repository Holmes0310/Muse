import { describe, expect, it } from "vitest";
import { normalizeLink, parseLinkPage, isAllowedPageUrl } from "./linkInspection";

describe("link inspection", () => {
  it("deduplicates a Behance project across tracking parameters and slugs", () => {
    expect(normalizeLink("https://www.behance.net/gallery/226381751/Old?tracking_source=feed"))
      .toBe(normalizeLink("https://www.behance.net/gallery/226381751/New"));
  });
  it("parses reversed attributes and entities, excluding unrelated image hosts", () => {
    const result = parseLinkPage(`<title>Fallback</title><meta content='Zaptix &amp; UI' property='og:title'><meta content='Charging dashboard' name='description'><meta content='https://mir-s3-cdn-cf.behance.net/project_modules/1400/a.jpg' property='og:image'><img src='http://127.0.0.1/private'>`, "https://www.behance.net/gallery/226381751");
    expect(result.title).toBe("Zaptix & UI");
    expect(result.description).toBe("Charging dashboard");
    expect(result.previewImageUrl).toContain("behance.net/project_modules");
  });
  it.each(["http://localhost:3000", "https://www.behance.net.evil.test", "https://user:pass@www.behance.net/gallery/1", "https://www.behance.net:8080/gallery/1", "file:///etc/passwd"])("does not fetch %s", (url) => {
    expect(isAllowedPageUrl(url)).toBe(false);
  });
});
