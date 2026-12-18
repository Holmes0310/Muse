"use client";

import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import { resolveAssetFile } from "@/lib/inspiration/directory";
import type { AssetAnalysis, InspirationAsset, LibrarySource } from "@/lib/inspiration/types";
import { AssetThumbnail } from "./AssetThumbnail";

export function AssetPreviewDialog({
  asset,
  source,
  analysis,
  onRename,
  onClose,
}: {
  asset: InspirationAsset | null;
  source: LibrarySource | null;
  analysis: AssetAnalysis | null;
  onRename?: (name: string) => Promise<void>;
  onClose: () => void;
}) {
  const [resolvedOriginal, setResolvedOriginal] = useState<{ assetId: string; blob: Blob } | null>(null);
  const [name, setName] = useState("");
  const [savingName, setSavingName] = useState(false);

  useEffect(() => { setName(asset?.displayName || asset?.linkTitle || asset?.fileName || ""); }, [asset]);

  async function saveName() {
    const next = name.trim();
    if (!next || !onRename || savingName) return;
    setSavingName(true);
    try { await onRename(next); } finally { setSavingName(false); }
  }

  useEffect(() => {
    if (!asset?.sourceId || asset.originalBlob || !source?.directoryHandle) return;
    let cancelled = false;
    void resolveAssetFile(source.directoryHandle, asset.relativePath)
      .then((file) => { if (!cancelled) setResolvedOriginal({ assetId: asset.id, blob: file }); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [asset, source]);

  useEffect(() => {
    if (!asset) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [asset, onClose]);

  if (!asset) return null;
  const previewBlob = resolvedOriginal?.assetId === asset.id
    ? resolvedOriginal.blob
    : asset.originalBlob ?? asset.thumbnailBlob;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-6 backdrop-blur-sm" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-label={asset.fileName} className="flex max-h-full w-full max-w-6xl flex-col overflow-hidden border border-white/10 bg-[#121116] shadow-2xl">
        <header className="flex items-center justify-between gap-4 border-b border-white/8 px-5 py-4">
          <div className="min-w-0 flex-1"><div className="flex items-center gap-2"><label className="sr-only" htmlFor="preview-asset-name">素材名称</label><input id="preview-asset-name" value={name} onChange={(event) => setName(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void saveName(); }} className="min-w-0 flex-1 bg-transparent text-sm font-medium text-white outline-none focus:ring-1 focus:ring-violet-300/50" /><button type="button" aria-label="保存素材名称" disabled={!name.trim() || savingName} onClick={() => void saveName()} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-emerald-200 hover:bg-white/8 disabled:opacity-40"><Check size={16} /></button></div><p className="mt-1 truncate text-xs text-zinc-500">{asset.fileName} · {asset.relativePath}</p></div>
          <button type="button" onClick={onClose} aria-label="关闭图片预览" className="flex h-9 w-9 shrink-0 items-center justify-center text-zinc-400 hover:bg-white/8 hover:text-white"><X size={18} /></button>
        </header>
        <div className="grid min-h-0 flex-1 bg-black/40 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="flex min-h-[360px] items-center justify-center p-5">
            {previewBlob && <AssetThumbnail blob={previewBlob} alt={asset.fileName} />}
          </div>
          <aside className="border-t border-white/8 bg-white/[0.025] p-5 lg:border-l lg:border-t-0">
            <p className="text-xs text-zinc-500">图片分析</p>
            {analysis?.status === "processing" ? <p className="mt-3 text-sm text-zinc-400">正在识别图片内容…</p> : analysis?.status === "failed" ? <div className="mt-3"><p className="text-sm leading-6 text-rose-200">图片分析未完成</p><p className="mt-2 text-sm leading-6 text-zinc-400">{analysis.errorSummary ?? "请返回灵感库后重试。"}</p></div> : analysis?.visualSummary ? <><p className="mt-3 text-sm leading-6 text-zinc-200">{analysis.visualSummary}</p><AnalysisGroup label="类别" values={analysis.designTypes} /><AnalysisGroup label="风格" values={analysis.styles} /><AnalysisGroup label="场景" values={analysis.scenarios} /><AnalysisGroup label="关键词" values={analysis.keywords} /></> : <p className="mt-3 text-sm leading-6 text-zinc-500">尚未分析。返回灵感库后点击“分析图片”。</p>}
          </aside>
        </div>
      </section>
    </div>
  );
}

function AnalysisGroup({ label, values }: { label: string; values: string[] }) {
  if (!values.length) return null;
  return <section className="mt-5"><p className="text-xs text-zinc-500">{label}</p><div className="mt-2 flex flex-wrap gap-1.5">{values.map((value) => <span key={value} className="rounded border border-white/10 bg-white/5 px-2 py-1 text-xs text-zinc-300">{value}</span>)}</div></section>;
}
