"use client";

import { useRef, useState } from "react";
import { Clock3, Images, Inbox, Plus, Shuffle, Trash2, Upload } from "lucide-react";
import type { InspirationSystemView, LibrarySelection, LibrarySource } from "@/lib/inspiration/types";

const SYSTEM_VIEWS: ReadonlyArray<{
  id: InspirationSystemView;
  label: string;
  icon: typeof Images;
}> = [
  { id: "all", label: "全部灵感", icon: Images },
  { id: "unreviewed", label: "待整理", icon: Inbox },
  { id: "recent", label: "最近使用", icon: Clock3 },
  { id: "wander", label: "灵感漫游", icon: Shuffle },
  { id: "trash", label: "回收站", icon: Trash2 },
];

export function LibrarySidebarNavigation({
  sources,
  selection,
  viewCounts,
  onAddLibrary,
  onUploadImages,
  onMoveAsset,
  uploading = false,
  onSelectSystemView,
  onSelectLibrary,
}: {
  sources: LibrarySource[];
  selection: LibrarySelection;
  viewCounts?: Partial<Record<InspirationSystemView, number>>;
  onAddLibrary: () => void;
  onUploadImages?: (files: FileList, targetSourceId?: string) => void;
  onMoveAsset?: (assetId: string, sourceId: string) => Promise<string | null>;
  uploading?: boolean;
  onSelectSystemView: (view: InspirationSystemView) => void;
  onSelectLibrary: (sourceId: string) => void;
}) {
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [dragOverSourceId, setDragOverSourceId] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ assetId: string; sourceId: string; label: string } | null>(null);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <button
        type="button"
        onClick={onAddLibrary}
        className="muse-radius-field flex h-11 items-center gap-3 border border-white/10 bg-white/8 px-4 text-sm text-zinc-100 transition-colors hover:bg-white/12"
      >
        <Plus size={17} aria-hidden="true" />
        <span>新建灵感库</span>
      </button>

      <button
        type="button"
        onClick={() => imageInputRef.current?.click()}
        disabled={uploading}
        className="muse-radius-field mt-2 flex h-11 w-full items-center gap-3 border border-white/8 px-4 text-sm text-zinc-300 hover:bg-white/8 disabled:cursor-wait disabled:opacity-60"
      >
        <Upload size={16} aria-hidden="true" />
        <span>{uploading ? "上传中…" : "快速上传"}</span>
      </button>
      <input ref={imageInputRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/svg+xml" multiple className="sr-only" disabled={uploading} onChange={(event) => { if (event.target.files) onUploadImages?.(event.target.files); event.currentTarget.value = ""; }} />

      <nav aria-label="灵感库视图" className="mt-5 space-y-1">
        {SYSTEM_VIEWS.map(({ id, label, icon: Icon }) => {
          const active = selection.kind === "system" && selection.view === id;
          return (
            <button
              key={id}
              type="button"
              aria-label={label}
              aria-current={active ? "page" : undefined}
              onClick={() => onSelectSystemView(id)}
              className={`muse-radius-field flex h-10 w-full items-center gap-3 px-3 text-left text-sm transition-colors ${active ? "bg-white/10 text-white" : "text-zinc-400 hover:bg-white/6 hover:text-zinc-100"}`}
            >
              <Icon size={17} strokeWidth={1.7} aria-hidden="true" />
              <span className="min-w-0 flex-1">{label}</span>{viewCounts?.[id] !== undefined && <span aria-hidden="true" className="text-xs text-zinc-600">{viewCounts[id]}</span>}
            </button>
          );
        })}
      </nav>

      <section className="muse-sidebar-source-scroll mt-7 min-h-0 flex-1 overflow-y-auto pr-1">
        <h2 className="px-3 text-[11px] font-medium tracking-wide text-zinc-600">灵感库（{sources.length}）</h2>
        <div className="mt-2 space-y-1">
          {sources.map((source) => {
            const active = selection.kind === "library" && selection.sourceId === source.id;
            return (
              <button
                key={source.id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => onSelectLibrary(source.id)}
                onDragEnter={() => setDragOverSourceId(source.id)}
                onDragOver={(event) => { if (onMoveAsset) { event.preventDefault(); event.dataTransfer.dropEffect = "move"; } }}
                onDragLeave={() => setDragOverSourceId(null)}
                onDrop={(event) => { event.preventDefault(); setDragOverSourceId(null); const assetId = event.dataTransfer.getData("text/muse-asset"); if (assetId) { void onMoveAsset?.(assetId, source.id).then((previousSourceId) => { if (previousSourceId) setUndo({ assetId, sourceId: previousSourceId, label: source.displayName }); }); return; } if (event.dataTransfer.files.length) onUploadImages?.(event.dataTransfer.files, source.id); }}
                className={`muse-radius-field flex h-10 w-full items-center gap-3 px-3 text-left text-sm transition-colors ${dragOverSourceId === source.id ? "bg-violet-300/20 text-white ring-1 ring-violet-200/60" : active ? "bg-white/10 text-white" : "text-zinc-400 hover:bg-white/6 hover:text-zinc-100"}`}
              >
                <Images size={17} strokeWidth={1.7} aria-hidden="true" />
                <span className="truncate">{source.displayName}</span>
              </button>
            );
          })}
        </div>
      </section>
      {undo && onMoveAsset && <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-emerald-200/20 bg-emerald-200/10 px-3 py-2 text-xs text-emerald-100"><span>已添加到{undo.label}</span><button type="button" onClick={() => void onMoveAsset(undo.assetId, undo.sourceId).then(() => setUndo(null))} className="font-medium underline underline-offset-2">撤销</button></div>}
    </div>
  );
}
