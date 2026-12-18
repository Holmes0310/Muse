"use client";

import { useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { MuseMessage } from "@/lib/brainstorm/types";
import { MessageActions } from "./MessageActions";

function getDisplayContent(message: MuseMessage) {
  if (
    message.role === "assistant"
    && /(?:我们需要输出\s*JSON|需要遵守|输出格式|statePatch|skillOutput|briefReady)/.test(message.content)
  ) {
    return "这次没有生成可用成果。请重新发送，Muse 会自动校正输出格式。";
  }
  return message.content;
}

export function ConversationTimeline({
  messages,
  thinking,
  acceptedAnswerIds,
  onAcceptedChange,
}: {
  messages: MuseMessage[];
  thinking: boolean;
  acceptedAnswerIds: string[];
  onAcceptedChange: (messageId: string, accepted: boolean) => void;
}) {
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      if (typeof endRef.current?.scrollIntoView === "function") {
        endRef.current.scrollIntoView({ behavior: "smooth", block: "end" });
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [messages.length, thinking]);

  return (
    <div className="space-y-6 pb-8" aria-live="polite">
      {messages.map((message) => {
        const accepted = acceptedAnswerIds.includes(message.id);
        const displayContent = getDisplayContent(message);
        return (
          <article
            key={message.id}
            className={message.role === "user" ? "group ml-auto w-fit max-w-[min(78%,42rem)] text-zinc-100" : "group max-w-3xl text-zinc-200"}
          >
            <div className={message.role === "user" ? "muse-radius-card bg-white/10 px-5 py-3" : ""}>
              {message.role === "assistant" && <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.24em] text-violet-300">Muse</p>}
              <div className="prose prose-invert prose-zinc max-w-none text-[15px] leading-7 prose-p:my-2 prose-li:my-1">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{displayContent}</ReactMarkdown>
              </div>
              {message.attachments && message.attachments.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{message.attachments.map((attachment) => <span key={attachment.id} className="muse-radius-field border border-white/8 bg-black/15 px-2.5 py-1.5 text-xs text-zinc-400">{attachment.kind === "image" ? "图片" : "文档"} · {attachment.name}</span>)}</div>}
            </div>
            <MessageActions
              content={displayContent}
              role={message.role}
              accepted={accepted}
              onAcceptedChange={(next) => onAcceptedChange(message.id, next)}
            />
          </article>
        );
      })}
      {thinking && (
        <article className="max-w-3xl text-zinc-200" aria-label="Muse 正在思考">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.24em] text-violet-300">Muse</p>
          <div className="muse-radius-card inline-flex items-center gap-3 border border-white/8 bg-white/5 px-4 py-3 text-sm text-zinc-400">
            <span className="flex gap-1" aria-hidden="true">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-violet-300" />
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-violet-300 [animation-delay:150ms]" />
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-violet-300 [animation-delay:300ms]" />
            </span>
            正在理解你的设计问题…
          </div>
        </article>
      )}
      <div ref={endRef} />
    </div>
  );
}
