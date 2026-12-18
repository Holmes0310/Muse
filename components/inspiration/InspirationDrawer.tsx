"use client";

import { ExternalLink, Lightbulb, ThumbsDown, X } from "lucide-react";
import { resolveAssetFile } from "@/lib/inspiration/directory";
import type { LibrarySource } from "@/lib/inspiration/types";
import type { RankedLocalAsset } from "@/lib/inspiration/localRanker";
import { ReferenceCover } from "./ReferenceCover";

export function InspirationDrawer({
  open,
  items,
  sources,
  onClose,
  onOpen,
  onUse,
  onIrrelevant,
}: {
  open: boolean;
  items: RankedLocalAsset[];
  sources: LibrarySource[];
  onClose: () => void;
  onOpen: (assetId: string) => void;
  onUse: (item: RankedLocalAsset) => void;
  onIrrelevant: (item: RankedLocalAsset) => void;
}) {
  if (!open) return null;
  return <aside className="fixed inset-y-0 right-0 z-50 w-[420px] max-w-full border-l border-white/10 bg-[#111015]/95 p-5 shadow-2xl backdrop-blur-2xl">
    <div className="flex items-start justify-between"><div><p className="text-sm font-medium text-white">找到 {items.length} 个相关参考</p><p className="mt-1 text-xs text-zinc-500">基于当前 Brainstorm 的本地匹配</p></div><button type="button" onClick={onClose} aria-label="关闭灵感抽屉" className="flex h-9 w-9 items-center justify-center rounded-xl text-zinc-400 hover:bg-white/8 hover:text-white"><X size={18} /></button></div>
    <div className="mt-5 h-[calc(100%-72px)] space-y-3 overflow-y-auto pr-1">
      {items.map((item) => <article key={item.asset.id} className="muse-radius-card overflow-hidden border border-white/8 bg-white/[0.035]"><div className="aspect-[16/10] bg-white/4"><ReferenceCover asset={item.asset} /></div><div className="p-4"><p className="truncate text-sm font-medium text-white">{item.asset.displayName || item.asset.linkTitle || item.asset.fileName}</p><p className="mt-2 text-sm leading-6 text-zinc-400">{item.reason}</p><div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={() => { onOpen(item.asset.id); void openOriginal(sources.find((source) => source.id === item.asset.sourceId) ?? null, item); }} className="flex h-8 items-center gap-1.5 rounded-lg border border-white/10 px-2.5 text-xs text-zinc-300 hover:bg-white/8"><ExternalLink size={13} />{item.asset.kind === "link" ? "打开网页" : "查看原图"}</button><button type="button" onClick={() => onUse(item)} className="flex h-8 items-center gap-1.5 rounded-lg bg-white/12 px-2.5 text-xs text-white hover:bg-white/18"><Lightbulb size={13} />用于当前方案</button><button type="button" onClick={() => onIrrelevant(item)} className="flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs text-zinc-500 hover:bg-white/6 hover:text-zinc-300"><ThumbsDown size={13} />不相关</button></div></div></article>)}
    </div>
  </aside>;
}

async function openOriginal(source: LibrarySource | null, item: RankedLocalAsset) {
  if (item.asset.kind === "link" && item.asset.sourceUrl) { window.open(item.asset.sourceUrl, "_blank", "noopener,noreferrer"); return; }
  if (!source) return;
  const file = item.asset.originalBlob ?? (source?.directoryHandle ? await resolveAssetFile(source.directoryHandle, item.asset.relativePath) : null);
  if (!file) return;
  const url = URL.createObjectURL(file);
  window.open(url, "_blank", "noopener,noreferrer");
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
