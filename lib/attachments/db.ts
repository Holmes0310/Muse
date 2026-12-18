import Dexie, { type EntityTable } from "dexie";

export type AttachmentBlobRecord = { id: string; blob: Blob };

class MuseAttachmentDatabase extends Dexie {
  attachmentBlobs!: EntityTable<AttachmentBlobRecord, "id">;
  constructor() {
    super("muse-attachments");
    this.version(1).stores({ attachmentBlobs: "id" });
  }
}

export const attachmentDatabase = new MuseAttachmentDatabase();
export async function saveAttachmentBlob(id: string, blob: Blob): Promise<void> { await attachmentDatabase.attachmentBlobs.put({ id, blob }); }
export async function deleteAttachmentBlob(id: string): Promise<void> { await attachmentDatabase.attachmentBlobs.delete(id); }
export async function loadAttachmentBlob(id: string): Promise<Blob | null> {
  return (await attachmentDatabase.attachmentBlobs.get(id))?.blob ?? null;
}
