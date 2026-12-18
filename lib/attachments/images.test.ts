import { describe, expect, it } from "vitest";
import type { MuseMessage } from "@/lib/brainstorm/types";
import { collectAttachmentImages } from "./images";

describe("collectAttachmentImages", () => {
  it("loads stored image blobs but skips documents", async () => {
    const messages: MuseMessage[] = [{
      id: "message-1",
      role: "user",
      content: "分析附件",
      createdAt: new Date().toISOString(),
      attachments: [
        { id: "image-1", name: "screen.png", mimeType: "image/png", size: 3, kind: "image", extractedText: null, createdAt: new Date().toISOString() },
        { id: "doc-1", name: "notes.txt", mimeType: "text/plain", size: 3, kind: "document", extractedText: "abc", createdAt: new Date().toISOString() },
      ],
    }];
    const loadBlob = async (id: string) => id === "image-1" ? new Blob(["img"], { type: "image/png" }) : null;

    const result = await collectAttachmentImages(messages, loadBlob);

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ attachmentId: "image-1" });
    expect(result[0].dataUrl).toMatch(/^data:image\/png;base64,/);
  });
});
