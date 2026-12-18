import type { MuseMessage } from "@/lib/brainstorm/types";

export type AttachmentImagePayload = {
  attachmentId: string;
  dataUrl: string;
};

const MAX_CHAT_IMAGES = 8;

export async function collectAttachmentImages(
  messages: MuseMessage[],
  loadBlob: (id: string) => Promise<Blob | null>,
): Promise<AttachmentImagePayload[]> {
  const attachments = messages
    .flatMap((message) => message.attachments ?? [])
    .filter((attachment) => attachment.kind === "image")
    .slice(-MAX_CHAT_IMAGES);

  const images = await Promise.all(attachments.map(async (attachment) => {
    const blob = await loadBlob(attachment.id);
    if (!blob) return null;
    return { attachmentId: attachment.id, dataUrl: await blobToDataUrl(blob) };
  }));

  return images.filter((image): image is AttachmentImagePayload => image !== null);
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(String(reader.result)), { once: true });
    reader.addEventListener("error", () => reject(reader.error ?? new Error("无法读取图片附件")), { once: true });
    reader.readAsDataURL(blob);
  });
}
