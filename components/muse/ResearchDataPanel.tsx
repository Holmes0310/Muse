"use client";

import { BarChart3, Database, Trash2 } from "lucide-react";
import type { ResearchData } from "@/lib/research/data";

export function ResearchDataPanel({ data, onClear }: { data: ResearchData; onClear: () => void }) {
  const sourceCount = new Set(data.records.map((record) => record.source.split(" · ")[0])).size;
  return (
    <section data-testid="research-data-panel" className="muse-radius-panel mb-6 border border-emerald-300/15 bg-emerald-400/[0.035] p-5">
      <header className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3"><div className="muse-radius-field flex h-9 w-9 shrink-0 items-center justify-center border border-emerald-200/15 bg-emerald-300/8 text-emerald-200"><Database size={17} /></div><div><p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-emerald-200/70">研究资料</p><h2 className="mt-1 text-lg font-medium text-white">已导入 {data.records.length} 条记录</h2><p className="mt-1 text-xs text-zinc-500">数据保存在当前会话的浏览器本地存储中</p></div></div>
        <button type="button" aria-label="清空研究资料" title="清空研究资料" onClick={onClear} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-500 hover:bg-rose-400/10 hover:text-rose-200"><Trash2 size={15} /></button>
      </header>
      <div className="mt-5 grid gap-3 sm:grid-cols-3"><div className="muse-radius-field border border-white/7 bg-black/15 p-3"><p className="text-[11px] text-zinc-600">样本数</p><p className="mt-1 text-xl font-medium text-white">{data.records.length}</p></div><div className="muse-radius-field border border-white/7 bg-black/15 p-3"><p className="text-[11px] text-zinc-600">结构化字段</p><p className="mt-1 text-xl font-medium text-white">{data.fieldStats.length}</p></div><div className="muse-radius-field border border-white/7 bg-black/15 p-3"><p className="text-[11px] text-zinc-600">资料来源</p><p className="mt-1 truncate text-sm font-medium text-zinc-200">{sourceCount} 个文件</p></div></div>
      {data.fieldStats.length > 0 && <section className="mt-5 border-t border-white/8 pt-4"><h3 className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.16em] text-zinc-500"><BarChart3 size={14} />问卷字段统计</h3><div className="mt-3 space-y-3">{data.fieldStats.map((stat) => <div key={stat.field} className="border-b border-white/5 pb-3 last:border-0 last:pb-0"><div className="flex items-center justify-between gap-3 text-sm"><span className="truncate text-zinc-200">{stat.field}</span><span className="shrink-0 text-xs text-zinc-500">{stat.answered}/{data.records.length} 已回答 · 缺失 {stat.missing}</span></div>{stat.values.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{stat.values.map((item) => <span key={item.value} className="muse-radius-field border border-white/7 bg-white/[0.03] px-2 py-1 text-xs text-zinc-400">{item.value} · {item.count}（{Math.round((item.count / data.records.length) * 100)}%）</span>)}</div>}</div>)}</div></section>}
      <section className="mt-5 border-t border-white/8 pt-4"><h3 className="text-xs font-medium uppercase tracking-[0.16em] text-zinc-500">原始记录预览</h3><div className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1">{data.records.slice(-8).map((record) => <article key={record.id} className="muse-radius-field border border-white/7 bg-black/15 px-3 py-2.5"><p className="text-xs leading-5 text-zinc-300">{record.text || "（空记录）"}</p><p className="mt-1 text-[11px] text-zinc-600">{record.source}</p></article>)}</div></section>
    </section>
  );
}
