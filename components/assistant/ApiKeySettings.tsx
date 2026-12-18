"use client";

import { useEffect, useRef, useState } from "react";
import { Settings } from "lucide-react";
import { loadApiKeys, saveApiKeys, type ApiKeys } from "@/lib/apiKeys";

const FIELDS: { key: keyof ApiKeys; label: string; placeholder: string }[] = [
  { key: "deepseekApiKey", label: "DeepSeek API Key", placeholder: "sk-..." },
  { key: "qwenApiKey", label: "千问 API Key（对话与图片分析）", placeholder: "sk-..." },
  { key: "baiduApiKey", label: "百度语音合成 API Key", placeholder: "API Key" },
  { key: "baiduSecretKey", label: "百度语音合成 Secret Key", placeholder: "Secret Key" },
];

export function ApiKeySettings({ compact = false }: { compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const [keys, setKeys] = useState<ApiKeys>(() => loadApiKeys());
  const [saved, setSaved] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    function handleClickOutside(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  function handleSave() {
    saveApiKeys(keys);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1500);
  }

  return (
    <div ref={panelRef} className="relative z-50">
      {open && (
        <div className="muse-radius-panel absolute bottom-12 left-0 w-80 border border-white/10 bg-black/90 p-4 text-sm text-zinc-100 shadow-2xl backdrop-blur-xl">
          <p className="mb-3 text-xs text-zinc-400">
            密钥仅保存在浏览器本地（localStorage）。发起请求时会临时传给对应的模型服务，不会由 Muse 持久保存。
          </p>
          <div className="flex flex-col gap-3">
            {FIELDS.map((field) => (
              <label key={field.key} className="flex flex-col gap-1">
                <span className="text-xs text-zinc-400">{field.label}</span>
                <input
                  type="password"
                  autoComplete="off"
                  value={keys[field.key]}
                  onChange={(e) => setKeys((prev) => ({ ...prev, [field.key]: e.target.value }))}
                  placeholder={field.placeholder}
                  className="muse-radius-field border border-white/10 bg-white/5 px-3 py-2 text-zinc-100 outline-none placeholder:text-zinc-600 focus:border-white/30"
                />
              </label>
            ))}
          </div>
          <button
            type="button"
            onClick={handleSave}
            className="muse-radius-field mt-4 w-full bg-white px-3 py-2 text-sm font-medium text-black transition-opacity hover:opacity-90"
          >
            {saved ? "已保存" : "保存"}
          </button>
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="API Key 设置"
        className={`flex rounded-xl border border-white/10 bg-black/25 text-zinc-300 backdrop-blur-xl transition-colors hover:bg-white/8 hover:text-white ${compact ? "h-10 w-10 items-center justify-center" : "h-10 w-full items-center gap-2 px-3"}`}
      >
        <Settings size={18} />
        {!compact && <span className="text-sm">设置</span>}
      </button>
    </div>
  );
}
