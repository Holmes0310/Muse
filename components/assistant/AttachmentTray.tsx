import { FileText, ImageIcon, X } from "lucide-react";
import type { MuseAttachment } from "@/lib/brainstorm/types";

export function AttachmentTray({ attachments, onRemove }: { attachments: MuseAttachment[]; onRemove: (id: string) => void }) {
  if (!attachments.length) return null;
  return <div className="flex flex-wrap gap-2 px-4 pt-3">{attachments.map((attachment) => (
    <div key={attachment.id} className="muse-radius-field flex max-w-56 items-center gap-2 border border-white/8 bg-white/6 px-3 py-2 text-xs text-zinc-300">
      {attachment.kind === "image" ? <ImageIcon size={15} className="shrink-0 text-violet-300" /> : <FileText size={15} className="shrink-0 text-sky-300" />}
      <span className="truncate">{attachment.name}</span>
      <button type="button" aria-label={`移除 ${attachment.name}`} onClick={() => onRemove(attachment.id)} className="ml-auto shrink-0 rounded-md p-1 text-zinc-500 hover:bg-white/10 hover:text-white"><X size={13} /></button>
    </div>
  ))}</div>;
}
