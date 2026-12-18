"use client";

import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { AssetAnalysis, InspirationAsset } from '@/lib/inspiration/types';

export type OrganizationEdit = { displayName: string; userDesignTypes: string[]; userTags: string[] };

export function AssetEditor({ asset, analysis, onSave, onClose, onScreenshot, onRename }: {
  asset: InspirationAsset; analysis: AssetAnalysis | null;
  onSave: (edit: OrganizationEdit) => Promise<void>; onClose: () => void;
  onScreenshot?: (file: File) => Promise<void>;
  onRename?: (name: string) => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(asset.displayName || asset.linkTitle || asset.fileName);
  const [categories, setCategories] = useState((asset.organizationConfirmedAt || asset.userDesignTypes?.length ? asset.userDesignTypes ?? [] : analysis?.designTypes ?? []).join('，'));
  const [tags, setTags] = useState((asset.organizationConfirmedAt || asset.userTags?.length ? asset.userTags ?? [] : analysis?.keywords ?? []).join('，'));
  const [error, setError] = useState(''); const [saving, setSaving] = useState(false);
  const [screenshotMessage, setScreenshotMessage] = useState('');
  useEffect(() => { const element = dialog.current; element?.showModal?.(); return () => element?.close?.(); }, []);
  const split = (value: string) => [...new Set(value.split(/[,，\n]/).map((item) => item.trim()).filter(Boolean))];
  return <dialog ref={dialog} aria-label="整理素材" onCancel={(event) => { event.preventDefault(); onClose(); }} className="m-auto max-h-[calc(100dvh-32px)] w-[calc(100%-32px)] max-w-lg overflow-y-auto rounded-lg border border-white/15 bg-[#16141c] p-6 text-zinc-200 backdrop:bg-black/75">
    <form onSubmit={async (event) => {
      event.preventDefault(); const userDesignTypes = split(categories); const userTags = split(tags);
      if (!name.trim() || (!userDesignTypes.length && !userTags.length)) { setError('请填写名称，以及至少一个分类或标签'); return; }
      setSaving(true); setError('');
      try { await onSave({ displayName: name.trim(), userDesignTypes, userTags }); onClose(); }
      catch { setError('保存失败，请重试'); } finally { setSaving(false); }
    }}>
      <div className="mb-5 flex items-center justify-between"><h2 className="text-lg font-medium">整理素材</h2><button aria-label="关闭整理窗口" title="关闭" type="button" onClick={onClose} className="flex h-8 w-8 items-center justify-center"><X size={18} /></button></div>
      {asset.kind === 'link' && onScreenshot && <label className="mb-4 block text-sm">补充截图<input type="file" accept="image/png,image/jpeg,image/webp" className="mt-2 block max-w-full text-xs" onChange={async (event) => { const file = event.target.files?.[0]; if (!file) return; setScreenshotMessage('保存中'); try { await onScreenshot(file); setScreenshotMessage('截图已保存'); } catch { setScreenshotMessage('截图保存失败，请重试'); } }} /><span role="status" className="mt-2 block text-xs text-zinc-400">{screenshotMessage}</span></label>}
      <label className="block text-sm">名称<input autoFocus maxLength={100} value={name} onChange={(e) => setName(e.target.value)} className="mt-2 mb-4 h-10 w-full rounded border border-white/15 bg-black/20 px-3" /></label>
      <label className="block text-sm">分类<input maxLength={240} value={categories} onChange={(e) => setCategories(e.target.value)} placeholder="品牌设计、移动应用" className="mt-2 mb-4 h-10 w-full rounded border border-white/15 bg-black/20 px-3" /></label>
      <label className="block text-sm">标签<input maxLength={400} value={tags} onChange={(e) => setTags(e.target.value)} placeholder="蓝色、几何" className="mt-2 mb-4 h-10 w-full rounded border border-white/15 bg-black/20 px-3" /></label>
      {error && <p role="alert" className="mb-3 text-sm text-rose-300">{error}</p>}
      <div className="flex flex-wrap justify-end gap-3"><button type="button" onClick={onClose} className="h-10 px-3 text-sm">取消</button>
        {onRename && <button type="button" disabled={saving} className="h-10 px-3 text-sm disabled:opacity-50" onClick={async () => {
          if (!name.trim()) { setError('请填写名称'); return; }
          setSaving(true); setError('');
          try { await onRename(name.trim()); onClose(); } catch { setError('保存失败，请重试'); } finally { setSaving(false); }
        }}>仅保存名称</button>}
        <button disabled={saving} className="h-10 rounded bg-emerald-200 px-4 text-sm font-medium text-black disabled:opacity-50">{saving ? '保存中' : '保存并确认'}</button></div>
    </form>
  </dialog>;
}
