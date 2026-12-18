"use client";

import { Link2, Plus } from "lucide-react";
import { useState } from "react";

export function LinkComposer({ onSave }: { onSave: (url: string, title?: string) => Promise<void> }) {
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const extractTitleFromUrl = (url: string): string => {
    try {
      const parsed = new URL(url);
      const path = parsed.pathname.replace(/^\//, '').replace(/\/$/, '');
      const segments = path.split('/');
      const lastSegment = segments[segments.length - 1] || parsed.hostname;
      return lastSegment
        .replace(/[-_]/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase())
        .slice(0, 60);
    } catch {
      return '';
    }
  };

  const tryFetchTitle = async (url: string): Promise<string | null> => {
    try {
      const response = await fetch(url, { method: 'GET', mode: 'cors', cache: 'no-cache' });
      if (!response.ok) return null;
      const html = await response.text();
      const match = html.match(/<meta\s+property=["']og:title["']\s+content=["']([^"']+)["']/i)
        || html.match(/<title>([^<]+)<\/title>/i);
      if (match) {
        return match[1].replace(/\s*::\s*Behance\s*$/i, '').trim().slice(0, 160);
      }
    } catch {
      // CORS or network error, ignore
    }
    return null;
  };

  return <form className="mt-5 flex max-w-2xl flex-wrap gap-2" onSubmit={async (event) => {
    event.preventDefault(); if (!url.trim() || saving) return;
    setSaving(true); setError('');
    try {
      const finalUrl = url.trim();
      let finalTitle = title.trim() || undefined;
      if (!finalTitle) {
        const fetchedTitle = await tryFetchTitle(finalUrl);
        finalTitle = fetchedTitle || extractTitleFromUrl(finalUrl) || undefined;
      }
      await onSave(finalUrl, finalTitle);
      setUrl('');
      setTitle('');
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : '保存失败，请重试'); }
    finally { setSaving(false); }
  }}>
    <label className="muse-radius-field flex h-10 min-w-0 flex-1 items-center gap-2 border border-white/10 bg-black/20 px-3"><Link2 size={15} className="shrink-0 text-zinc-500" /><input aria-label="保存设计链接" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="粘贴设计网页链接" className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-zinc-600" /></label>
    <input aria-label="链接标题（可选）" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="自定义标题（可选）" className="muse-radius-field h-10 w-48 border border-white/10 bg-black/20 px-3 text-sm text-white outline-none placeholder:text-zinc-600" />
    <button type="submit" disabled={saving} className="muse-radius-field flex h-10 shrink-0 items-center gap-2 border border-violet-300/25 bg-violet-300/10 px-3 text-sm text-violet-100 hover:bg-violet-300/15 disabled:opacity-50"><Plus size={15} />{saving ? '保存中' : '保存链接'}</button>
    {error && <p role="alert" className="w-full text-sm text-rose-300">{error}</p>}
  </form>;
}
