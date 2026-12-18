"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { liveQuery } from 'dexie';
import { inspirationDb } from "@/lib/inspiration/db";
import { resolveAssetFile, scanDirectory, supportsDirectoryAccess } from "@/lib/inspiration/directory";
import { fingerprintFile } from "@/lib/inspiration/fingerprint";
import { createThumbnail } from "@/lib/inspiration/thumbnail";
import { createInspirationRepository } from "@/lib/inspiration/repository";
import { analyzeImage } from "@/lib/inspiration/imageAnalysis";
import { loadApiKeys } from "@/lib/apiKeys";
import { normalizeLink } from '@/lib/inspiration/linkUrls';
import { QWEN_VISION_MODEL } from "@/lib/qwenVision";
import { findMatchingSource } from "@/lib/inspiration/sourceIdentity";
import { isAssetOrganized } from "@/lib/inspiration/organization";
import type {
  AssetAnalysis,
  InspirationAsset,
  InspirationSystemView,
  LibrarySelection,
  LibrarySource,
} from "@/lib/inspiration/types";

const repository = createInspirationRepository(inspirationDb);
const activeAnalyses = new Set<string>();
const readLibrary = () => Promise.all([
  repository.listActiveSources(), repository.listAssets(), repository.listAnalyses(),
]);

type CreateLibraryResult =
  | { ok: true; sourceId: string }
  | { ok: false; reason: "invalid-name" }
  | { ok: false; reason: "duplicate"; sourceId: string }
  | { ok: false; reason: "save-failed" };

export function useInspirationLibrary() {
  const [sources, setSources] = useState<LibrarySource[]>([]);
  const [assets, setAssets] = useState<InspirationAsset[]>([]);
  const [analyses, setAnalyses] = useState<AssetAnalysis[]>([]);
  const [selection, setSelection] = useState<LibrarySelection>({ kind: "system", view: "all" });
  const [query, setQuery] = useState("");
  const [syncingSourceId, setSyncingSourceId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [pendingDirectory, setPendingDirectory] = useState<FileSystemDirectoryHandle | null>(null);
  const [creationError, setCreationError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [analyzingAssetIds, setAnalyzingAssetIds] = useState<Set<string>>(() => new Set());
  const [wanderRevision, setWanderRevision] = useState(0);
  const supported = supportsDirectoryAccess();

  const applySnapshot = useCallback(([nextSources, nextAssets, nextAnalyses]: Awaited<ReturnType<typeof readLibrary>>) => {
    setSources(nextSources);
    setAssets(nextAssets);
    // Do not persist this recovery state: another browser tab may still be working.
    setAnalyses(nextAnalyses.map((analysis) => analysis.status === 'processing' && !activeAnalyses.has(analysis.assetId)
      ? { ...analysis, status: 'failed', errorSummary: '上次分析已中断，可重新分析；素材已保留' }
      : analysis));
  }, []);
  const reload = useCallback(async () => applySnapshot(await readLibrary()), [applySnapshot]);

  useEffect(() => {
    const subscription = liveQuery(readLibrary).subscribe({
      next: applySnapshot,
      error: () => setError('灵感库读取失败，请检查浏览器存储空间后重试'),
    });
    return () => subscription.unsubscribe();
  }, [applySnapshot]);

  const syncSource = useCallback(async (target: LibrarySource) => {
    setSyncingSourceId(target.id);
    setError(null);
    try {
      if (!target.directoryHandle) throw new Error("上传图片来源不需要同步文件夹");
      const scanned = await scanDirectory(target.directoryHandle, target.id);
      await repository.applyScan(target.id, scanned, new Date().toISOString());
      await reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "文件夹同步失败");
    } finally {
      setSyncingSourceId(null);
    }
  }, [reload]);

  const createLibrary = useCallback(async (
    displayName: string,
    directoryHandle?: FileSystemDirectoryHandle,
  ): Promise<CreateLibraryResult> => {
    const normalizedName = displayName.trim();
    if (!normalizedName) return { ok: false, reason: "invalid-name" };
    const duplicate = directoryHandle ? await findMatchingSource(directoryHandle, sources) : null;
    if (duplicate) {
      setCreationError(`该文件夹已关联到“${duplicate.displayName}”`);
      return { ok: false, reason: "duplicate", sourceId: duplicate.id };
    }

    const now = new Date().toISOString();
    const nextSource: LibrarySource = {
      id: crypto.randomUUID(),
      displayName: normalizedName,
      kind: "folder",
      ...(directoryHandle ? { directoryHandle } : {}),
      createdAt: now,
      lastScannedAt: null,
      permissionState: "granted",
      removedAt: null,
    };
    try {
      await repository.saveSource(nextSource);
      setSources((current) => [...current, nextSource]);
      setSelection({ kind: "library", sourceId: nextSource.id });
      setPendingDirectory(null);
      setCreationError(null);
      setCreateDialogOpen(false);
      if (directoryHandle) await syncSource(nextSource);
      return { ok: true, sourceId: nextSource.id };
    } catch {
      setCreationError("灵感库创建失败，请重试");
      return { ok: false, reason: "save-failed" };
    }
  }, [sources, syncSource]);

  const choosePendingDirectory = useCallback(async () => {
    if (!window.showDirectoryPicker) return null;
    try {
      const handle = await window.showDirectoryPicker();
      setPendingDirectory(handle);
      setCreationError(null);
      return handle;
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === "AbortError") return null;
      setCreationError("无法授权该文件夹");
      return null;
    }
  }, []);

  const connectFolder = useCallback(async () => {
    const handle = await choosePendingDirectory();
    if (handle) await createLibrary(handle.name, handle);
  }, [choosePendingDirectory, createLibrary]);

  const analyzeAssets = useCallback(async (targets: InspirationAsset[], suppliedKey?: string) => {
    const apiKey = suppliedKey ?? loadApiKeys().qwenApiKey;
    setError(null);
    for (const asset of targets) {
      if (activeAnalyses.has(asset.id)) continue;
      activeAnalyses.add(asset.id);
      setAnalyzingAssetIds((current) => new Set(current).add(asset.id));
      const processing: AssetAnalysis = { assetId: asset.id, status: "processing", visualSummary: "", designTypes: [], styles: [], colors: [], composition: [], scenarios: [], keywords: [], model: QWEN_VISION_MODEL, analyzedAt: null, errorSummary: null };
      try {
        await repository.saveAnalysis(processing);
        setAnalyses((current) => [...current.filter((analysis) => analysis.assetId !== asset.id), processing]);
        let prepared = asset;
        if (asset.kind === 'link' && !asset.originalBlob) {
          const response = await fetch('/api/inspiration/inspect-link', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: asset.sourceUrl }), signal: AbortSignal.timeout(15000) });
          const inspected = await response.json();
          if (!response.ok) throw new Error(inspected.error || '网页暂时无法读取');
          const metadata = { linkTitle: String(inspected.title || ''), linkDescription: String(inspected.description || ''), previewImageUrl: inspected.previewImageUrl || null };
          await repository.patchAsset(asset.id, metadata);
          prepared = { ...asset, ...metadata };
          setAssets((current) => current.map((item) => item.id === asset.id ? { ...item, ...metadata } : item));
        }
        if (!apiKey) {
          const pending: AssetAnalysis = { ...processing, status: 'pending', visualSummary: prepared.linkDescription || '', errorSummary: '素材已保存，请在设置中填写千问 API Key 后分析' };
          await repository.saveAnalysis(pending);
          setAnalyses((current) => [...current.filter((item) => item.assetId !== asset.id), pending]);
          continue;
        }
        const result = await analyzeImage(prepared, apiKey);
        await repository.saveAnalysis(result);
        if (!asset.displayName && result.suggestedName) {
          await repository.applySuggestedName(asset.id, result.suggestedName);
          setAssets((current) => current.map((item) => item.id === asset.id && !item.displayName ? { ...item, displayName: result.suggestedName } : item));
        }
        setAnalyses((current) => [...current.filter((analysis) => analysis.assetId !== asset.id), result]);
      } catch (cause) {
        const failed: AssetAnalysis = { ...processing, status: "failed", errorSummary: cause instanceof Error ? cause.message : "图片分析失败" };
        await repository.saveAnalysis(failed).catch(() => setError('分析状态保存失败，请检查浏览器存储空间'));
        setAnalyses((current) => [...current.filter((analysis) => analysis.assetId !== asset.id), failed]);
      } finally {
        activeAnalyses.delete(asset.id);
        setAnalyzingAssetIds((current) => { const next = new Set(current); next.delete(asset.id); return next; });
      }
    }
  }, []);

  const uploadImages = useCallback(async (files: FileList | File[], targetSourceId?: string) => {
    const selected = Array.from(files).filter((file) => /^(image\/(png|jpeg|webp|gif|avif)|image\/svg\+xml)$/.test(file.type) || /\.(png|jpe?g|webp|gif|avif|svg)$/i.test(file.name));
    if (!selected.length) {
      setError("请选择 PNG、JPG、WebP、GIF、AVIF 或 SVG 图片");
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const now = new Date().toISOString();
      const selectedTargetId = targetSourceId ?? (selection.kind === "library" ? selection.sourceId : undefined);
      const selectedTarget = selectedTargetId ? sources.find((source) => source.id === selectedTargetId) : null;
      const sourceId = selectedTarget && !selectedTarget.directoryHandle ? selectedTarget.id : "uploaded-images";
      let uploadSource = sources.find((source) => source.id === sourceId);
      if (!uploadSource) {
        uploadSource = { id: sourceId, displayName: "我的上传", kind: "uploads", createdAt: now, lastScannedAt: null, permissionState: "granted", removedAt: null };
        await repository.saveSource(uploadSource);
        setSources((current) => [...current, uploadSource!]);
      }
      const uploadedAssets: InspirationAsset[] = [];
      let skipped = 0;
      for (const file of selected) {
        try {
          const thumbnail = await createThumbnail(file);
          const relativePath = file.name;
          const fingerprint = await fingerprintFile(file, relativePath);
          uploadedAssets.push({ id: fingerprint, sourceId, fingerprint, relativePath, fileName: file.name, mimeType: file.type || "application/octet-stream", width: thumbnail.width, height: thumbnail.height, fileSize: file.size, fileLastModified: file.lastModified, thumbnailBlob: thumbnail.blob, originalBlob: file, available: true, createdAt: now, updatedAt: now, firstViewedAt: null, lastUsedAt: null, trashedAt: null });
        } catch {
          skipped++;
        }
      }
      await repository.addUploadedAssets(sourceId, uploadedAssets, now);
      setSelection({ kind: "library", sourceId });
      await reload();
      const apiKey = loadApiKeys().qwenApiKey;
      const existingIds = new Set(assets.map((asset) => asset.id));
      const newAssets = uploadedAssets.filter((asset) => !existingIds.has(asset.id));
      if (apiKey && newAssets.length) void analyzeAssets(newAssets, apiKey);
      if (skipped) setError(`${skipped} 张图片无法读取，其余图片已保留。请检查文件是否损坏。`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "图片导入失败，请重试");
    } finally {
      setUploading(false);
    }
  }, [analyzeAssets, assets, reload, selection, sources]);

  const moveAsset = useCallback(async (assetId: string, sourceId: string) => {
    const target = sources.find((source) => source.id === sourceId);
    if (!target || target.directoryHandle) return null;
    const asset = assets.find((item) => item.id === assetId);
    if (!asset || asset.trashedAt || asset.sourceId === sourceId) return null;
    const previousSourceId = asset.sourceId;
    let originalBlob = asset.originalBlob;
    const origin = sources.find((source) => source.id === asset.sourceId);
    try {
      if (!originalBlob && origin?.directoryHandle) {
        originalBlob = await resolveAssetFile(origin.directoryHandle, asset.relativePath);
        await repository.patchAsset(assetId, { originalBlob });
      }
    await repository.moveAsset(assetId, sourceId);
    setAssets((current) => current.map((asset) => asset.id === assetId ? { ...asset, originalBlob, sourceId, updatedAt: new Date().toISOString() } : asset));
    } catch { setError("归类失败，素材未移动；请检查文件夹权限或浏览器存储空间"); return null; }
    return previousSourceId;
  }, [assets, sources]);

  const saveLink = useCallback(async (sourceUrl: string, title?: string) => {
    let normalizedUrl: string;
    try { normalizedUrl = normalizeLink(sourceUrl); } catch { throw new Error('请输入有效的 HTTP 或 HTTPS 链接'); }
    let parsedUrl: URL;
    try { parsedUrl = new URL(normalizedUrl); } catch { throw new Error('请输入有效的网页链接'); }
    if (!/^https?:$/.test(parsedUrl.protocol)) throw new Error('目前只支持 http 或 https 链接');
    const now = new Date().toISOString();
    const sourceId = "saved-links";
    let linkSource = sources.find((source) => source.id === sourceId);
    if (!linkSource) {
      linkSource = { id: sourceId, displayName: "保存的链接", kind: "uploads", createdAt: now, lastScannedAt: null, permissionState: "granted", removedAt: null };
      await repository.saveSource(linkSource);
    }
    const id = `link-${encodeURIComponent(normalizedUrl)}`;
    const displayName = title?.trim() || null;
    const asset: InspirationAsset = { id, sourceId, kind: "link", fingerprint: id, relativePath: normalizedUrl, fileName: `${parsedUrl.hostname}${parsedUrl.pathname}`, displayName, sourceUrl: normalizedUrl, linkTitle: title?.trim() || null, linkDescription: null, organizationConfirmedAt: null, userDesignTypes: [], userTags: [], mimeType: "text/uri-list", width: 4, height: 3, fileSize: 0, fileLastModified: 0, thumbnailBlob: new Blob(), available: true, createdAt: now, updatedAt: now, firstViewedAt: null, lastUsedAt: null, trashedAt: null };
    const saved = await repository.saveLinkAsset(asset);
    setSelection({ kind: "library", sourceId });
    await reload();
    if (saved.id !== id || saved.createdAt !== now) setError('这份链接已收藏，原有名称和标签已保留。');
  }, [reload, sources]);

  const selectSystemView = useCallback((view: InspirationSystemView) => {
    setSelection({ kind: "system", view });
    if (view === "wander") setWanderRevision((current) => current + 1);
  }, []);

  const selectLibrary = useCallback((sourceId: string) => {
    setSelection({ kind: "library", sourceId });
  }, []);

  const selectedSource = selection.kind === "library"
    ? sources.find((source) => source.id === selection.sourceId) ?? null
    : null;

  const visibleAssets = useMemo(() => {
    const activeSourceIds = new Set(sources.map((source) => source.id));
    const sourceMap = new Map(sources.map((source) => [source.id, source]));
    const active = assets.filter((asset) => asset.available && activeSourceIds.has(asset.sourceId));
    let selected = active;
    if (selection.kind === "library") {
      selected = active.filter((asset) => asset.sourceId === selection.sourceId && !asset.trashedAt);
    } else if (selection.view === "unreviewed") {
      selected = active.filter((asset) => !isAssetOrganized(asset, sourceMap.get(asset.sourceId)) && !asset.trashedAt);
    } else if (selection.view === "recent") {
      selected = active
        .filter((asset) => asset.lastUsedAt && !asset.trashedAt)
        .sort((left, right) => right.lastUsedAt!.localeCompare(left.lastUsedAt!));
    } else if (selection.view === "trash") {
      selected = active.filter((asset) => asset.trashedAt);
    } else {
      selected = active.filter((asset) => !asset.trashedAt);
    }
    if (selection.kind === "system" && selection.view === "wander") {
      selected = [...selected].sort((left, right) => seededOrder(left.id, wanderRevision) - seededOrder(right.id, wanderRevision));
    }
    const normalized = query.trim().toLowerCase();
    if (!normalized) return selected;
    const analysisMap = new Map(analyses.map((analysis) => [analysis.assetId, analysis]));
    return selected.filter((asset) => {
      const analysis = analysisMap.get(asset.id);
      return [asset.displayName, asset.linkTitle, asset.fileName, asset.relativePath, ...(asset.userDesignTypes ?? []), ...(asset.userTags ?? []), analysis?.visualSummary, ...(analysis?.keywords ?? []), ...(analysis?.colors ?? []), ...(analysis?.designTypes ?? [])]
        .join(" ")
        .toLowerCase()
        .includes(normalized);
    });
  }, [analyses, assets, query, selection, sources, wanderRevision]);
  const viewCounts = useMemo(() => {
    const activeSources = new Set(sources.map((source) => source.id));
    const sourceMap = new Map(sources.map((source) => [source.id, source]));
    const active = assets.filter((asset) => asset.available && activeSources.has(asset.sourceId));
    return {
      all: active.filter((asset) => !asset.trashedAt).length,
      unreviewed: active.filter((asset) => !asset.trashedAt && !isAssetOrganized(asset, sourceMap.get(asset.sourceId))).length,
      recent: active.filter((asset) => !asset.trashedAt && asset.lastUsedAt).length,
      trash: active.filter((asset) => Boolean(asset.trashedAt)).length,
    };
  }, [assets, sources]);

  const renameLibrary = useCallback(async (sourceId: string, displayName: string) => {
    const normalized = displayName.trim();
    if (!normalized) return;
    await repository.renameSource(sourceId, normalized);
    setSources((current) => current.map((source) => source.id === sourceId ? { ...source, displayName: normalized } : source));
  }, []);

  const removeLibrary = useCallback(async (sourceId: string) => {
    await repository.removeSource(sourceId, new Date().toISOString());
    setSources((current) => current.filter((source) => source.id !== sourceId));
    setSelection({ kind: "system", view: "all" });
  }, []);

  const markAssetUsed = useCallback(async (assetId: string) => {
    const usedAt = new Date().toISOString();
    await repository.markAssetUsed(assetId, usedAt);
    setAssets((current) => current.map((asset) => asset.id === assetId ? {
      ...asset,
      firstViewedAt: asset.firstViewedAt ?? usedAt,
      lastUsedAt: usedAt,
    } : asset));
  }, []);

  const confirmAssetOrganization = useCallback(async (assetId: string, edit: { displayName: string; userDesignTypes: string[]; userTags: string[] }) => {
    if (!edit.displayName.trim() || (!edit.userDesignTypes.length && !edit.userTags.length)) throw new Error('请先填写分类或标签');
    const organizationConfirmedAt = new Date().toISOString();
    await repository.updateAssetOrganization(assetId, { ...edit, organizationConfirmedAt });
    setAssets((current) => current.map((asset) => asset.id === assetId ? { ...asset, ...edit, organizationConfirmedAt } : asset));
  }, []);

  const renameAsset = useCallback(async (assetId: string, displayName: string) => {
    await repository.updateAssetOrganization(assetId, { displayName });
    setAssets((current) => current.map((asset) => asset.id === assetId ? { ...asset, displayName } : asset));
  }, []);

  const attachScreenshot = useCallback(async (assetId: string, file: File) => {
    const thumbnail = await createThumbnail(file);
    const patch = { originalBlob: file, thumbnailBlob: thumbnail.blob, width: thumbnail.width, height: thumbnail.height };
    await repository.patchAsset(assetId, patch);
    setAssets((current) => current.map((asset) => asset.id === assetId ? { ...asset, ...patch } : asset));
  }, []);

  const trashAsset = useCallback(async (assetId: string) => {
    const trashedAt = new Date().toISOString();
    await repository.trashAsset(assetId, trashedAt);
    setAssets((current) => current.map((asset) => asset.id === assetId ? { ...asset, trashedAt } : asset));
  }, []);

  const restoreAsset = useCallback(async (assetId: string) => {
    await repository.restoreAsset(assetId);
    setAssets((current) => current.map((asset) => asset.id === assetId ? { ...asset, trashedAt: null } : asset));
  }, []);

  const purgeAsset = useCallback(async (assetId: string) => {
    await repository.purgeAssetIndex(assetId);
    setAssets((current) => current.filter((asset) => asset.id !== assetId));
  }, []);

  return {
    supported,
    sources,
    selection,
    selectedSource,
    source: selectedSource ?? sources[0] ?? null,
    assets,
    analyses,
    visibleAssets,
    viewCounts,
    filteredAssets: visibleAssets,
    query,
    syncing: syncingSourceId !== null,
    syncingSourceId,
    error,
    createDialogOpen,
    pendingDirectory,
    creationError,
    uploading,
    analyzingAssetIds,
    setQuery,
    openCreateDialog: () => { setCreateDialogOpen(true); setCreationError(null); },
    closeCreateDialog: () => { setCreateDialogOpen(false); setPendingDirectory(null); setCreationError(null); },
    choosePendingDirectory,
    createLibrary,
    connectFolder,
    uploadImages,
    moveAsset,
    saveLink,
    analyzeAssets,
    selectSystemView,
    selectLibrary,
    refreshWander: () => setWanderRevision((current) => current + 1),
    renameLibrary,
    removeLibrary,
    syncSource,
    sync: () => selectedSource && syncSource(selectedSource),
    markAssetUsed,
    confirmAssetOrganization,
    renameAsset,
    attachScreenshot,
    trashAsset,
    restoreAsset,
    purgeAsset,
    repository,
    refresh: reload,
  };
}

function seededOrder(id: string, revision: number) {
  let value = revision + 2166136261;
  for (const character of id) value = Math.imul(value ^ character.charCodeAt(0), 16777619);
  return value >>> 0;
}
