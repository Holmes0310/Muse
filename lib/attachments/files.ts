import type { MuseAttachment } from "@/lib/brainstorm/types";

const ACCEPTED_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp", "pdf", "txt", "md", "csv", "tsv"]);
const TEXT_EXTENSIONS = new Set(["txt", "md", "csv", "tsv"]);
const extensionOf = (name: string) => name.split(".").pop()?.toLowerCase() ?? "";

export function isAcceptedAttachment(file: File): boolean { return ACCEPTED_EXTENSIONS.has(extensionOf(file.name)); }

async function extractPdfText(file: File): Promise<string> {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const document = await getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const pages: string[] = [];
  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
    const page = await document.getPage(pageNumber);
    const content = await page.getTextContent();
    pages.push(content.items.flatMap((item) => "str" in item ? [item.str] : []).join(" "));
  }
  return pages.join("\n").trim().slice(0, 20_000);
}

export async function prepareAttachment(file: File): Promise<{ metadata: MuseAttachment; blob: Blob }> {
  if (!isAcceptedAttachment(file)) throw new Error(`不支持 ${file.name} 的文件格式`);
  const extension = extensionOf(file.name);
  return {
    metadata: {
      id: crypto.randomUUID(), name: file.name, mimeType: file.type || (extension === "pdf" ? "application/pdf" : "application/octet-stream"),
      size: file.size, kind: file.type.startsWith("image/") ? "image" : "document",
      extractedText: TEXT_EXTENSIONS.has(extension)
        ? (await file.text()).slice(0, 20_000)
        : extension === "pdf" ? await extractPdfText(file) : null,
      createdAt: new Date().toISOString(),
    },
    blob: file,
  };
}
