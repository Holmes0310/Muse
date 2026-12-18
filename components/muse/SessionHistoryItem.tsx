"use client";

import { useEffect, useRef, useState } from "react";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import type { MuseSessionSummary } from "@/lib/brainstorm/types";
import { getSkillLabel } from "./sessionPresentation";

type SessionHistoryItemProps = {
  session: MuseSessionSummary;
  active: boolean;
  onSelect: () => void;
  onRename: (title: string) => void;
  onDelete: () => void;
};

export function SessionHistoryItem({
  session,
  active,
  onSelect,
  onRename,
  onDelete,
}: SessionHistoryItemProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [title, setTitle] = useState(session.title);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (renaming) inputRef.current?.select();
  }, [renaming]);

  function saveRename() {
    if (title.trim()) onRename(title);
    else setTitle(session.title);
    setRenaming(false);
  }

  if (renaming) {
    return (
      <input
        ref={inputRef}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        onBlur={saveRename}
        onKeyDown={(event) => {
          if (event.key === "Enter") saveRename();
          if (event.key === "Escape") {
            setTitle(session.title);
            setRenaming(false);
          }
        }}
        aria-label="重命名对话"
        className="muse-radius-field h-9 w-full border border-white/15 bg-white/8 px-3 text-sm text-zinc-100 outline-none focus:border-white/30"
      />
    );
  }

  return (
    <div className="group relative">
      <button
        type="button"
        onClick={onSelect}
        aria-current={active ? "page" : undefined}
        className={`muse-radius-field flex h-9 w-full items-center pr-8 pl-3 text-left text-[13px] transition-colors ${
          active ? "bg-white/9 text-zinc-100 ring-1 ring-white/8" : "text-zinc-500 hover:bg-white/5 hover:text-zinc-200"
        }`}
      >
        <span className="min-w-0 truncate">{session.title}</span>
        <span className="ml-2 shrink-0 rounded-md bg-white/5 px-1.5 py-0.5 text-[9px] text-zinc-600">{getSkillLabel(session.skill)}</span>
      </button>
      <button
        type="button"
        aria-label={`管理 ${session.title}`}
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((value) => !value)}
        className={`absolute top-1 right-1 flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition-opacity hover:bg-white/8 hover:text-white ${
          menuOpen ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
        }`}
      >
        <MoreHorizontal size={16} />
      </button>
      {menuOpen && (
        <div className="muse-radius-field absolute top-9 right-1 z-40 w-32 border border-white/10 bg-zinc-950/95 p-1 shadow-2xl backdrop-blur-xl">
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              setTitle(session.title);
              setRenaming(true);
            }}
            className="muse-radius-field flex h-8 w-full items-center gap-2 px-2 text-xs text-zinc-300 hover:bg-white/8"
          >
            <Pencil size={14} />重命名
          </button>
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              if (window.confirm("删除这条对话？此操作无法撤销。")) onDelete();
            }}
            className="muse-radius-field flex h-8 w-full items-center gap-2 px-2 text-xs text-rose-300 hover:bg-rose-400/10"
          >
            <Trash2 size={14} />删除
          </button>
        </div>
      )}
    </div>
  );
}
