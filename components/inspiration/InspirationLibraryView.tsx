"use client";

import { useState, type ReactNode } from "react";
import { RefreshCw, Search, Shuffle, Sparkles, Trash2, RotateCcw, X } from "lucide-react";
import { AssetPreviewDialog } from "./AssetPreviewDialog";
import { ReferenceCover } from './ReferenceCover';
import { AssetEditor } from './AssetEditor';
import { LinkComposer } from "./LinkComposer";
import type { ReturnTypeOfLibrary } from "./libraryTypes";
import type { InspirationSystemView } from "@/lib/inspiration/types";
import { isAssetOrganized } from "@/lib/inspiration/organization";

const VIEW_COPY: Record<InspirationSystemView, { title: string; description: string }> = {
  all: { title: "全部灵感", description: "汇总所有灵感库中的设计参考。" },
  unreviewed: { title: "待整理", description: "尚未归入本地文件夹或确认分类、标签的设计参考。" },
  recent: { title: "最近使用", description: "最近查看或用于方案的设计参考。" },
  wander: { title: "灵感漫游", description: "打乱熟悉的顺序，重新发现已有收藏。" },
  trash: { title: "回收站", description: "这里只管理 Muse 索引，不会删除本地原图。" },
};

export function InspirationLibraryView({ library, captureControls }: { library: ReturnTypeOfLibrary; captureControls?: ReactNode }) {
  const [previewAssetId, setPreviewAssetId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const editing = library.assets.find((asset) => asset.id === editingId);

  const systemCopy = library.selection.kind === "system" ? VIEW_COPY[library.selection.view] : null;
  const title = library.selectedSource?.displayName ?? systemCopy?.title ?? "全部灵感";
  const description = library.selectedSource
    ? library.selectedSource.id === 'saved-links' ? '收藏的网页参考' : library.selectedSource.kind === "uploads" ? "当前浏览器中保存的图片" : "关联的本地文件夹"
    : systemCopy?.description ?? VIEW_COPY.all.description;
  const isTrash = library.selection.kind === "system" && library.selection.view === "trash";
  const isWander = library.selection.kind === "system" && library.selection.view === "wander";
  const previewAsset = library.visibleAssets.find((asset) => asset.id === previewAssetId) ?? null;
  const previewSource = previewAsset ? library.sources.find((source) => source.id === previewAsset.sourceId) ?? null : null;
  const analysisMap = new Map(library.analyses.map((analysis) => [analysis.assetId, analysis]));
  const sourceMap = new Map(library.sources.map((source) => [source.id, source]));
  const analyzableAssets = library.visibleAssets.filter((asset) => !asset.trashedAt && (asset.kind !== 'link' || Boolean(asset.originalBlob)));
  const analyzing = (library.analyzingAssetIds?.size ?? 0) > 0;

  return (
    <section
      className={`mx-auto flex min-h-0 w-full max-w-[1320px] flex-1 flex-col px-2 pb-10 pt-6 transition-colors ${dragActive ? "rounded-2xl bg-violet-300/5 ring-1 ring-violet-200/50" : ""}`}
      onDragEnter={() => { if (library.selectedSource && !isTrash) setDragActive(true); }}
      onDragOver={(event) => { if (library.selectedSource && !isTrash) { event.preventDefault(); event.dataTransfer.dropEffect = "copy"; } }}
      onDragLeave={(event) => { if (event.currentTarget === event.target) setDragActive(false); }}
      onDrop={(event) => {
        event.preventDefault(); setDragActive(false);
        const target = library.selectedSource;
        if (!target || isTrash) return;
        const assetId = event.dataTransfer.getData("text/muse-asset");
        if (assetId) { void library.moveAsset(assetId, target.id); return; }
        if (event.dataTransfer.files.length) library.uploadImages(event.dataTransfer.files, target.id);
      }}
    >
      <div className="flex shrink-0 flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 flex-1 basis-full sm:basis-0">
          <p className="text-xs tracking-[0.22em] text-zinc-500">MUSE LIBRARY</p>
          <h1 className="mt-2 text-3xl font-medium text-white">{title}</h1>
          <p className="mt-2 text-sm text-zinc-400">{description}</p>
          <LinkComposer onSave={library.saveLink} />
        </div>
        <div className="flex items-center gap-2">
          {isWander && (
            <button type="button" onClick={library.refreshWander} className="muse-radius-field flex h-10 items-center gap-2 border border-white/10 px-4 text-sm text-zinc-300 hover:bg-white/8">
              <Shuffle size={16} />换一批
            </button>
          )}
          {library.selectedSource?.directoryHandle && (
            <button
              type="button"
              aria-label={`同步${library.selectedSource.displayName}`}
              disabled={library.syncingSourceId === library.selectedSource.id}
              onClick={() => void library.syncSource(library.selectedSource!)}
              className="muse-radius-field flex h-10 items-center gap-2 border border-white/10 px-4 text-sm text-zinc-300 hover:bg-white/8 disabled:opacity-50"
            >
              <RefreshCw size={16} className={library.syncingSourceId === library.selectedSource.id ? "animate-spin" : ""} />
              {library.syncingSourceId === library.selectedSource.id ? "同步中" : "同步"}
            </button>
          )}
          {!isTrash && analyzableAssets.length > 0 && (
            <button type="button" disabled={analyzing} onClick={() => void library.analyzeAssets(analyzableAssets)} className="muse-radius-field flex h-10 items-center gap-2 border border-emerald-300/25 bg-emerald-300/10 px-4 text-sm text-emerald-100 hover:bg-emerald-300/15 disabled:cursor-wait disabled:opacity-60">
              <Sparkles size={16} />{analyzing ? "分析中…" : "分析当前素材"}
            </button>
          )}
        </div>
      </div>

      {captureControls}
      <div className="mt-5 flex shrink-0 flex-wrap items-center justify-between gap-4 border-y border-white/7 py-4">
        <p className="text-xs text-zinc-500">
          {library.visibleAssets.length} 个素材
          {library.selectedSource?.lastScannedAt ? ` · 最近同步 ${new Date(library.selectedSource.lastScannedAt).toLocaleString()}` : ""}
        </p>
        <label className="muse-radius-field flex h-10 w-72 max-w-full items-center gap-2 border border-white/10 bg-black/20 px-3">
          <Search size={15} className="text-zinc-500" />
          <input aria-label="搜索灵感" value={library.query} onChange={(event) => library.setQuery(event.target.value)} placeholder="搜索名称、分类或标签" className="min-w-0 w-full bg-transparent text-sm text-white outline-none placeholder:text-zinc-600" />
        </label>
      </div>

      {library.error && <p className="mt-4 text-sm text-rose-300">{library.error}</p>}
      <div className="muse-library-scroll mt-6 min-h-0 flex-1 overflow-y-auto pr-2">
      <div className="grid grid-cols-1 gap-4 pb-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
        {library.visibleAssets.map((asset) => (
          <article key={asset.id} draggable={!isTrash} onDragStart={(event) => { event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/muse-asset", asset.id); }} className="muse-radius-card group overflow-hidden border border-white/8 bg-black/20">
            {asset.kind === 'link' && asset.sourceUrl ? <a href={asset.sourceUrl} target="_blank" rel="noreferrer" onClick={() => void library.markAssetUsed(asset.id)} aria-label={`打开链接 ${asset.displayName || asset.linkTitle || asset.fileName}`} className="block aspect-[4/3] w-full overflow-hidden"><ReferenceCover asset={asset} source={sourceMap.get(asset.sourceId)} /></a> : <button type="button" onClick={() => { setPreviewAssetId(asset.id); void library.markAssetUsed(asset.id); }} aria-label={`打开 ${asset.displayName || asset.fileName}`} className="block aspect-[4/3] w-full overflow-hidden"><ReferenceCover asset={asset} source={sourceMap.get(asset.sourceId)} /></button>}
            <div className="flex items-center gap-2 p-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-zinc-100">{asset.displayName || asset.linkTitle || asset.fileName}</p>
                <p className="mt-1 text-xs text-zinc-400">{isAssetOrganized(asset, sourceMap.get(asset.sourceId)) ? '已整理' : '待整理'} · {asset.kind === 'link' ? '网页' : '图片'}</p>
                {asset.displayName && <p className="mt-1 truncate text-[11px] text-zinc-600">{asset.fileName}</p>}
                <p className="mt-1 line-clamp-2 text-xs leading-5 text-zinc-500">{assetDescription(analysisMap.get(asset.id), asset.relativePath)}</p>
                <div className="mt-2 flex flex-wrap gap-1">{(isAssetOrganized(asset, sourceMap.get(asset.sourceId)) ? [...(asset.userDesignTypes ?? []), ...(asset.userTags ?? [])] : analysisMap.get(asset.id)?.designTypes ?? []).slice(0, 4).map((tag, index) => <span key={`${tag}-${index}`} className="rounded border border-emerald-200/12 bg-emerald-200/7 px-1.5 py-0.5 text-[10px] text-emerald-100/80">{tag}</span>)}</div>
                {!isTrash && <div className="mt-3 flex flex-wrap items-center gap-3"><button type="button" onClick={() => setEditingId(asset.id)} className="text-xs text-emerald-200">重命名</button><button type="button" onClick={() => setEditingId(asset.id)} className="text-xs text-zinc-300">{isAssetOrganized(asset, sourceMap.get(asset.sourceId)) ? '编辑整理' : '确认整理'}</button><button type="button" disabled={analyzing} onClick={() => void library.analyzeAssets([asset])} className="text-xs text-zinc-300 disabled:opacity-50">重新分析</button></div>}
              </div>
              {isTrash ? (
                <>
                  <button type="button" aria-label={`恢复 ${asset.fileName}`} onClick={() => void library.restoreAsset(asset.id)} className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-white/8 hover:text-white"><RotateCcw size={14} /></button>
                  <button type="button" aria-label={`彻底清除 ${asset.fileName} 的 Muse 索引`} onClick={() => void library.purgeAsset(asset.id)} className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-rose-400/10 hover:text-rose-300"><X size={14} /></button>
                </>
              ) : (
                <button type="button" aria-label={`移到回收站 ${asset.fileName}`} onClick={() => void library.trashAsset(asset.id)} className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-600 opacity-0 transition-opacity hover:bg-white/8 hover:text-zinc-300 group-hover:opacity-100"><Trash2 size={14} /></button>
              )}
            </div>
          </article>
        ))}
      </div>
      </div>

      {!library.syncing && library.visibleAssets.length === 0 && (
        <LibraryNotice
          title={emptyTitle(library.sources.length, title, isTrash)}
          description={emptyDescription(library.sources.length, isTrash)}
        />
      )}
      <AssetPreviewDialog asset={previewAsset} source={previewSource} analysis={previewAsset ? analysisMap.get(previewAsset.id) ?? null : null} onRename={previewAsset ? (name) => library.renameAsset(previewAsset.id, name) : undefined} onClose={() => setPreviewAssetId(null)} />
      {editing && <AssetEditor key={editing.id} asset={editing} analysis={analysisMap.get(editing.id) ?? null} onSave={(edit) => library.confirmAssetOrganization(editing.id, edit)} onRename={(name) => library.renameAsset(editing.id, name)} onScreenshot={(file) => library.attachScreenshot(editing.id, file)} onClose={() => setEditingId(null)} />}
    </section>
  );
}

function assetDescription(analysis: ReturnTypeOfLibrary["analyses"][number] | undefined, fallback: string) {
  if (analysis?.status === "processing") return "正在读取并分析素材…";
  if (analysis?.status === "failed") return analysis.errorSummary ?? "分析失败，请点击“分析图片”重试。";
  if (analysis?.status === 'pending') return analysis.errorSummary || '待分析';
  return analysis?.visualSummary || (fallback.startsWith('http') ? '点击卡片打开原网页' : fallback);
}

function emptyTitle(sourceCount: number, title: string, isTrash: boolean) {
  if (isTrash) return "回收站是空的";
  if (!sourceCount) return "还没有灵感库";
  return `${title}中还没有素材`;
}

function emptyDescription(sourceCount: number, isTrash: boolean) {
  if (isTrash) return "从 Muse 移除的灵感会暂时出现在这里。";
  if (!sourceCount) return "从左侧上传图片，或导入一个包含图片的本地文件夹。";
  return "同步本地文件夹后，图片会出现在这里。";
}

function LibraryNotice({ title, description }: { title: string; description: string }) {
  return <div className="muse-radius-panel mx-auto mt-20 max-w-xl border border-white/8 bg-black/20 px-8 py-14 text-center"><h2 className="text-xl font-medium text-white">{title}</h2><p className="mt-3 text-sm leading-6 text-zinc-400">{description}</p></div>;
}
