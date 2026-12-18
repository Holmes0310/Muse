"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FolderOpen, Images, X } from "lucide-react";

type CreateResult =
  | { ok: true; sourceId: string }
  | { ok: false; reason: "invalid-name" | "save-failed" }
  | { ok: false; reason: "duplicate"; sourceId: string };

export function CreateLibraryDialog({
  open,
  supported,
  pendingDirectory,
  creationError,
  onChooseDirectory,
  onCreate,
  onSelectExisting,
  onClose,
}: {
  open: boolean;
  supported: boolean;
  pendingDirectory: FileSystemDirectoryHandle | null;
  creationError: string | null;
  onChooseDirectory: () => Promise<FileSystemDirectoryHandle | null>;
  onCreate: (name: string, handle?: FileSystemDirectoryHandle) => Promise<CreateResult>;
  onSelectExisting: (sourceId: string) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [directory, setDirectory] = useState<FileSystemDirectoryHandle | null>(pendingDirectory);
  const [duplicateSourceId, setDuplicateSourceId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const close = useCallback(() => {
    setName("");
    setDirectory(null);
    setDuplicateSourceId(null);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    queueMicrotask(() => inputRef.current?.focus());
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("keydown", closeOnEscape);
      previousFocus?.focus();
    };
  }, [close, open]);

  if (!open) return null;

  async function chooseDirectory() {
    const handle = await onChooseDirectory();
    if (!handle) return;
    setDirectory(handle);
    setName((current) => current.trim() ? current : handle.name);
    setDuplicateSourceId(null);
  }

  async function submit() {
    if (!name.trim() || submitting) return;
    setSubmitting(true);
    const result = await onCreate(name, directory ?? undefined);
    if (!result.ok && result.reason === "duplicate") setDuplicateSourceId(result.sourceId);
    if (result.ok) {
      setName("");
      setDirectory(null);
      setDuplicateSourceId(null);
    }
    setSubmitting(false);
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/65 px-6 backdrop-blur-md"
      onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-library-title"
        className="muse-radius-panel w-full max-w-[520px] border border-white/12 bg-[#15131a]/95 p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-5">
          <div className="flex gap-3">
            <div className="muse-radius-field flex h-11 w-11 shrink-0 items-center justify-center bg-white/8 text-violet-200">
              <Images size={20} aria-hidden="true" />
            </div>
            <div>
              <h2 id="create-library-title" className="text-lg font-medium text-white">创建灵感库</h2>
              <p className="mt-1 text-sm text-zinc-500">先创建一个灵感空间，也可以稍后再关联文件夹。</p>
            </div>
          </div>
          <button type="button" onClick={close} aria-label="关闭" className="flex h-9 w-9 items-center justify-center rounded-xl text-zinc-500 hover:bg-white/8 hover:text-white">
            <X size={17} />
          </button>
        </div>

        <label className="mt-6 block text-sm text-zinc-300" htmlFor="library-name">灵感库名称</label>
        <input
          ref={inputRef}
          id="library-name"
          value={name}
          onChange={(event) => { setName(event.target.value); setDuplicateSourceId(null); }}
          placeholder="例如：品牌设计"
          className="muse-radius-field mt-2 h-11 w-full border border-white/10 bg-black/25 px-4 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-violet-300/45"
        />

        <button
          type="button"
          aria-label="选择本地文件夹"
          onClick={() => void chooseDirectory()}
          disabled={!supported}
          className="muse-radius-field mt-4 flex min-h-12 w-full items-center gap-3 border border-white/10 bg-white/5 px-4 text-left text-sm text-zinc-300 hover:bg-white/8 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <FolderOpen size={18} aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="block text-zinc-200">关联本地文件夹（可选）</span>
            <span className="mt-0.5 block truncate text-xs text-zinc-500">{directory?.name ?? "暂不关联，先创建空白库"}</span>
          </span>
        </button>

        <p className="mt-4 text-xs leading-5 text-zinc-500">原图保留在本地，Muse 只保存缩略图和索引。</p>
        {creationError && <p className="mt-3 text-sm text-rose-300">{creationError}</p>}
        {duplicateSourceId && (
          <button type="button" onClick={() => onSelectExisting(duplicateSourceId)} className="mt-2 text-sm text-violet-200 hover:text-violet-100">前往已有灵感库</button>
        )}

        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={close} className="muse-radius-field h-10 px-5 text-sm text-zinc-400 hover:bg-white/6 hover:text-white">取消</button>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={!name.trim() || submitting}
            className="muse-radius-field h-10 bg-white px-5 text-sm font-medium text-black transition-opacity disabled:cursor-not-allowed disabled:opacity-30"
          >
            {submitting ? "创建中…" : "创建灵感库"}
          </button>
        </div>
      </section>
    </div>
  );
}
