"use client";

import { useState } from "react";
import { Check, Copy, ThumbsDown, ThumbsUp } from "lucide-react";

type MessageActionsProps = {
  content: string;
  role: "user" | "assistant";
  accepted?: boolean;
  onAcceptedChange?: (accepted: boolean) => void;
};

export function MessageActions({ content, role, accepted = false, onAcceptedChange }: MessageActionsProps) {
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<"helpful" | "unhelpful" | null>(null);

  async function copy() {
    await navigator.clipboard?.writeText(content);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1200);
  }

  const buttonClass = "inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs text-zinc-500 transition-colors hover:bg-white/7 hover:text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300/60";

  return (
    <div className={`mt-1 flex items-center gap-0.5 ${role === "user" ? "justify-end" : "justify-start"}`}>
      <button type="button" className={buttonClass} aria-label={role === "user" ? "复制问题" : "复制回答"} onClick={() => void copy()}>
        {copied ? <Check size={14} /> : <Copy size={14} />}
        {copied && <span>已复制</span>}
      </button>
      {role === "assistant" && (
        <>
          <button type="button" className={buttonClass} aria-label="有帮助" aria-pressed={feedback === "helpful"} onClick={() => setFeedback(feedback === "helpful" ? null : "helpful")}><ThumbsUp size={14} /></button>
          <button type="button" className={buttonClass} aria-label="没有帮助" aria-pressed={feedback === "unhelpful"} onClick={() => setFeedback(feedback === "unhelpful" ? null : "unhelpful")}><ThumbsDown size={14} /></button>
          <button
            type="button"
            className={`${buttonClass} ${accepted ? "bg-violet-400/10 text-violet-200" : ""}`}
            aria-label={accepted ? "移出方案" : "加入方案"}
            aria-pressed={accepted}
            onClick={() => onAcceptedChange?.(!accepted)}
          >
            <Check size={14} />{accepted ? "已加入" : "加入方案"}
          </button>
        </>
      )}
    </div>
  );
}
