"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export function DesignBriefCard({ markdown }: { markdown: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      window.prompt("复制下面的设计简报：", markdown);
    }
  }

  return (
    <section className="muse-radius-panel border border-violet-300/20 bg-violet-400/8 p-5 backdrop-blur-xl">
      <div className="mb-4 flex items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-violet-300">Design brief</p>
          <h2 className="mt-1 text-lg font-medium text-white">已确认的设计简报</h2>
        </div>
        <button onClick={copy} className="muse-radius-capsule border border-white/10 px-3 py-2 text-xs text-zinc-300 hover:text-white">
          {copied ? "已复制" : "复制 Markdown"}
        </button>
      </div>
      <div className="prose prose-invert prose-zinc max-w-none text-sm leading-7">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{markdown}</ReactMarkdown>
      </div>
    </section>
  );
}
