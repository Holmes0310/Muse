import { describe, expect, it } from "vitest";
import { isAcceptedAttachment, prepareAttachment } from "./files";

describe("attachment files", () => {
  it("accepts the approved image and document formats only", () => {
    expect(isAcceptedAttachment(new File(["x"], "cover.webp", { type: "image/webp" }))).toBe(true);
    expect(isAcceptedAttachment(new File(["x"], "notes.md", { type: "text/markdown" }))).toBe(true);
    expect(isAcceptedAttachment(new File(["x"], "brief.pdf", { type: "application/pdf" }))).toBe(true);
    expect(isAcceptedAttachment(new File(["x"], "archive.zip", { type: "application/zip" }))).toBe(false);
  });

  it("extracts text from a markdown attachment", async () => {
    const result = await prepareAttachment(new File(["# 设计目标"], "brief.md", { type: "text/markdown" }));
    expect(result.metadata.kind).toBe("document");
    expect(result.metadata.extractedText).toBe("# 设计目标");
  });

  it("extracts readable text from a PDF attachment", async () => {
    const objects = [
      "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
      "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
      "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n",
      "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
      "5 0 obj\n<< /Length 39 >>\nstream\nBT /F1 18 Tf 30 100 Td (Muse brief) Tj ET\nendstream\nendobj\n",
    ];
    let pdf = "%PDF-1.4\n";
    const offsets = [0];
    for (const object of objects) { offsets.push(pdf.length); pdf += object; }
    const xref = pdf.length;
    pdf += `xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map((offset) => String(offset).padStart(10, "0") + " 00000 n \n").join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;

    const result = await prepareAttachment(new File([pdf], "brief.pdf", { type: "application/pdf" }));
    expect(result.metadata.extractedText).toContain("Muse brief");
  }, 20_000);
});
