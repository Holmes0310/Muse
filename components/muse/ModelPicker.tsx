"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { MUSE_MODEL_OPTIONS } from "@/lib/modelProvider";
import type { MuseModel } from "@/lib/brainstorm/types";

export function ModelPicker({
  model,
  onModelChange,
}: {
  model: MuseModel;
  onModelChange: (model: MuseModel) => void;
}) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(() => Math.max(0, MUSE_MODEL_OPTIONS.findIndex((option) => option.value === model)));
  const rootRef = useRef<HTMLDivElement>(null);
  const selected = MUSE_MODEL_OPTIONS.find((option) => option.value === model) ?? MUSE_MODEL_OPTIONS[0];

  useEffect(() => {
    if (!open) return;
    const closeOnOutside = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", closeOnOutside);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("mousedown", closeOnOutside);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  function openMenu() {
    setActiveIndex(Math.max(0, MUSE_MODEL_OPTIONS.findIndex((option) => option.value === model)));
    setOpen(true);
  }

  function choose(nextModel: MuseModel) {
    onModelChange(nextModel);
    setOpen(false);
  }

  function handleTriggerKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openMenu();
    }
  }

  function handleListKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((current) => (current + 1) % MUSE_MODEL_OPTIONS.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((current) => (current - 1 + MUSE_MODEL_OPTIONS.length) % MUSE_MODEL_OPTIONS.length);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      choose(MUSE_MODEL_OPTIONS[activeIndex].value);
    }
  }

  return (
    <div ref={rootRef} className="relative w-full">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`选择模型，当前 ${selected.label}`}
        onClick={() => open ? setOpen(false) : openMenu()}
        onKeyDown={handleTriggerKeyDown}
        className="muse-radius-capsule flex h-11 w-full items-center justify-between gap-3 border border-white/10 bg-black/30 px-4 text-left text-sm text-zinc-200 outline-none backdrop-blur-xl transition-colors hover:border-white/20 hover:bg-black/40 focus-visible:border-violet-300/45"
      >
        <span className="truncate">{selected.label}</span>
        <ChevronDown size={15} strokeWidth={1.75} className={`shrink-0 text-zinc-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="模型"
          aria-activedescendant={`model-option-${MUSE_MODEL_OPTIONS[activeIndex].value}`}
          tabIndex={-1}
          onKeyDown={handleListKeyDown}
          className="muse-radius-card absolute left-0 top-[calc(100%+8px)] z-50 w-full overflow-hidden border border-white/12 bg-[#16141c]/95 p-1.5 shadow-2xl backdrop-blur-2xl"
        >
          {MUSE_MODEL_OPTIONS.map((option, index) => {
            const isSelected = option.value === model;
            const isActive = index === activeIndex;
            return (
              <button
                key={option.value}
                id={`model-option-${option.value}`}
                type="button"
                role="option"
                aria-label={option.label}
                aria-selected={isSelected}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => choose(option.value)}
                className={`muse-radius-field flex w-full items-start gap-3 px-3 py-2.5 text-left outline-none transition-colors ${isActive ? "bg-white/9" : "hover:bg-white/7"}`}
              >
                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center text-violet-200">{isSelected && <Check size={14} />}</span>
                <span className="min-w-0">
                  <span className="block text-sm text-zinc-100">{option.label}</span>
                  <span className="mt-1 block text-[11px] leading-4 text-zinc-500">{option.description}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
