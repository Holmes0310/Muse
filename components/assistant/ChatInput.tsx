import { useLayoutEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { ArrowUp, Check, ChevronDown, Database, Mic, Paperclip, Plus } from "lucide-react";
import BorderGlow from "@/components/BorderGlow";
import { MUSE_SKILL_OPTIONS } from "@/lib/brainstorm/skills";
import type { MuseAttachment, MuseSkillId } from "@/lib/brainstorm/types";
import { deleteAttachmentBlob, saveAttachmentBlob } from "@/lib/attachments/db";
import { isAcceptedAttachment, prepareAttachment } from "@/lib/attachments/files";
import { AttachmentTray } from "./AttachmentTray";
import { parseResearchFile, type ResearchData } from "@/lib/research/data";

function StopIcon() {
  return <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><rect width="12" height="12" rx="2" /></svg>;
}

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
};

export function ChatInput({ busy, skill, onSkillChange, onSubmit, onStop, onResearchImport }: {
  busy: boolean;
  skill: MuseSkillId;
  onSkillChange: (skill: MuseSkillId) => void;
  onSubmit: (question: string, attachments: MuseAttachment[]) => void;
  onStop: () => void;
  onResearchImport?: (data: ResearchData) => void;
}) {
  const [value, setValue] = useState("");
  const [attachments, setAttachments] = useState<MuseAttachment[]>([]);
  const [listening, setListening] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const researchInputRef = useRef<HTMLInputElement | null>(null);
  const textAreaRef = useRef<HTMLTextAreaElement | null>(null);
  const skillMenuRef = useRef<HTMLDivElement | null>(null);
  const [skillMenuOpen, setSkillMenuOpen] = useState(false);

  useLayoutEffect(() => {
    const element = textAreaRef.current;
    if (!element) return;
    element.style.height = "0px";
    element.style.height = `${Math.min(element.scrollHeight, 144)}px`;
  }, [value]);

  useLayoutEffect(() => {
    if (!skillMenuOpen) return;
    const close = (event: MouseEvent) => {
      if (!skillMenuRef.current?.contains(event.target as Node)) setSkillMenuOpen(false);
    };
    window.addEventListener("mousedown", close);
    return () => window.removeEventListener("mousedown", close);
  }, [skillMenuOpen]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy || (!value.trim() && attachments.length === 0)) return;
    onSubmit(value.trim(), attachments);
    setValue("");
    setAttachments([]);
  }

  async function addFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []).filter(isAcceptedAttachment);
    const prepared = await Promise.all(files.map(prepareAttachment));
    await Promise.all(prepared.map((item) => saveAttachmentBlob(item.metadata.id, item.blob)));
    setAttachments((current) => [...current, ...prepared.map((item) => item.metadata)].slice(0, 8));
    event.target.value = "";
  }

  async function importResearch(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || !onResearchImport) return;
    onResearchImport(parseResearchFile(await file.text(), file.name));
    event.target.value = "";
  }

  function removeAttachment(id: string) {
    setAttachments((current) => current.filter((item) => item.id !== id));
    void deleteAttachmentBlob(id);
  }

  function startVoiceInput() {
    const SpeechRecognition = (window as typeof window & { webkitSpeechRecognition?: new () => SpeechRecognitionLike }).webkitSpeechRecognition;
    if (!SpeechRecognition) return;
    const recognition = new SpeechRecognition();
    recognition.lang = "zh-CN";
    recognition.interimResults = false;
    recognition.onresult = (event) => setValue((current) => `${current}${current ? " " : ""}${event.results[0]?.[0]?.transcript ?? ""}`);
    recognition.onend = () => setListening(false);
    setListening(true);
    recognition.start();
  }

  return (
    <BorderGlow className="mx-auto w-full max-w-none" glowColor="270 80% 65%" colors={["#8b5cf6", "#38bdf8", "#f472b6"]}>
      <form onSubmit={handleSubmit} className="pb-3">
        <AttachmentTray attachments={attachments} onRemove={removeAttachment} />
        <textarea ref={textAreaRef} value={value} onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }}
          disabled={busy} rows={1} placeholder="告诉 Muse 你正在设计什么……"
          className="muse-input-scrollbar block max-h-36 min-h-14 w-full resize-none overflow-y-auto bg-transparent px-5 pt-4 text-base leading-7 text-zinc-100 outline-none placeholder:text-zinc-500 disabled:opacity-50" />
        <div className="mt-1 flex items-center gap-2 px-3">
          <input ref={fileInputRef} type="file" multiple accept=".png,.jpg,.jpeg,.webp,.pdf,.txt,.md" aria-label="选择附件" className="sr-only" onChange={(event) => void addFiles(event)} />
          <input ref={researchInputRef} type="file" accept=".csv,.tsv,.txt,.md" aria-label="导入研究资料" className="sr-only" onChange={(event) => void importResearch(event)} />
          <button type="button" aria-label="添加附件" onClick={() => fileInputRef.current?.click()} className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/6 text-zinc-300 hover:bg-white/10 hover:text-white"><Plus size={18} /></button>
          <Paperclip size={14} className="-ml-1 text-zinc-600" aria-hidden="true" />
          {onResearchImport && <button type="button" aria-label="导入研究资料" title="导入研究资料" onClick={() => researchInputRef.current?.click()} className="flex h-9 w-9 items-center justify-center rounded-xl text-zinc-400 hover:bg-white/7 hover:text-white"><Database size={17} /></button>}
          <div ref={skillMenuRef} className="relative">
            <button type="button" role="combobox" value={skill} aria-haspopup="listbox" aria-controls="muse-skill-options" aria-expanded={skillMenuOpen} aria-label="工作模式" onClick={() => setSkillMenuOpen((open) => !open)} onKeyDown={(event) => { if (event.key === "Escape") setSkillMenuOpen(false); }} className="flex h-9 min-w-36 items-center justify-between gap-3 rounded-xl border border-transparent bg-white/4 px-3 text-sm text-zinc-300 outline-none transition-colors hover:border-white/10 hover:bg-white/8 focus-visible:border-violet-300/40">
              <span>{MUSE_SKILL_OPTIONS.find((option) => option.id === skill)?.label ?? "Brainstorm"}</span><ChevronDown size={15} className={`text-zinc-500 transition-transform ${skillMenuOpen ? "rotate-180" : ""}`} />
            </button>
            {skillMenuOpen && <div id="muse-skill-options" role="listbox" aria-label="工作模式选项" className="muse-radius-card absolute bottom-[calc(100%+8px)] left-0 z-50 min-w-56 overflow-hidden border border-white/12 bg-[#16141c]/95 p-1.5 shadow-2xl backdrop-blur-2xl">
              {MUSE_SKILL_OPTIONS.map((option) => (
                <button key={option.id} type="button" role="option" aria-selected={skill === option.id} onClick={() => { onSkillChange(option.id); setSkillMenuOpen(false); }} className="muse-radius-field flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm text-zinc-200 transition-colors hover:bg-white/9">
                  <span className="flex h-4 w-4 items-center justify-center text-violet-200">{skill === option.id && <Check size={14} />}</span>
                  <span className="min-w-0">
                    <span className="block">{option.label}</span>
                    <span className="mt-0.5 block truncate text-[10px] text-zinc-500">{option.description}</span>
                  </span>
                </button>
              ))}
            </div>}
          </div>
          <div className="ml-auto flex items-center gap-2">
            <button type="button" aria-label="语音输入" aria-pressed={listening} onClick={startVoiceInput} className={`flex h-9 w-9 items-center justify-center rounded-xl ${listening ? "bg-violet-400/15 text-violet-200" : "text-zinc-400 hover:bg-white/7 hover:text-white"}`}><Mic size={18} /></button>
            {busy ? <button type="button" onClick={onStop} aria-label="停止" className="muse-radius-capsule flex h-9 w-9 items-center justify-center bg-white text-black"><StopIcon /></button>
              : <button type="submit" aria-label="发送" disabled={!value.trim() && attachments.length === 0} className="muse-radius-capsule flex h-9 w-9 items-center justify-center bg-white text-black transition-opacity disabled:opacity-35"><ArrowUp size={18} /></button>}
          </div>
        </div>
      </form>
    </BorderGlow>
  );
}
