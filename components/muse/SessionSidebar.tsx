"use client";

import { ChevronsLeft, ChevronsRight, Images, MessageSquare, Plus } from "lucide-react";
import { ApiKeySettings } from "@/components/assistant/ApiKeySettings";
import { LibrarySidebarNavigation } from "@/components/inspiration/LibrarySidebarNavigation";
import type { ReturnTypeOfLibrary } from "@/components/inspiration/libraryTypes";
import type { MuseSessionSummary } from "@/lib/brainstorm/types";
import { groupSessionSummaries } from "./sessionPresentation";
import { getWorkspaceActionLabel } from "./sessionPresentation";
import { SessionHistoryItem } from "./SessionHistoryItem";

type SessionSidebarProps = {
  collapsed: boolean;
  activeSessionId: string;
  summaries: MuseSessionSummary[];
  onCollapsedChange: (collapsed: boolean) => void;
  onCreate: () => void;
  onSelect: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
  workspace: "conversation" | "library";
  onWorkspaceChange: (workspace: "conversation" | "library") => void;
  onAddLibrary: () => void;
  library: ReturnTypeOfLibrary;
};

export function SessionSidebar(props: SessionSidebarProps) {
  const groups = groupSessionSummaries(props.summaries);
  const primaryLabel = getWorkspaceActionLabel(props.workspace);
  const runPrimaryAction = props.workspace === "conversation" ? props.onCreate : props.onAddLibrary;

  return (
    <aside className="muse-sidebar fixed inset-y-0 left-0 z-40 flex flex-col border-r border-white/7 bg-black/35 backdrop-blur-2xl">
      {props.collapsed ? (
        <div className="flex flex-1 flex-col items-center px-2 pt-4 pb-16">
          <button
            type="button"
            onClick={() => props.onCollapsedChange(false)}
            aria-label="展开历史记录"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-zinc-400 hover:bg-white/8 hover:text-white"
          >
            <ChevronsRight size={18} />
          </button>
          <button type="button" onClick={() => props.onWorkspaceChange("conversation")} aria-label="对话" className={`mt-4 flex h-9 w-9 items-center justify-center rounded-xl ${props.workspace === "conversation" ? "bg-white/10 text-white" : "text-zinc-500 hover:bg-white/8 hover:text-white"}`}><MessageSquare size={17} /></button>
          <button type="button" onClick={() => props.onWorkspaceChange("library")} aria-label="灵感库" className={`mt-2 flex h-9 w-9 items-center justify-center rounded-xl ${props.workspace === "library" ? "bg-white/10 text-white" : "text-zinc-500 hover:bg-white/8 hover:text-white"}`}><Images size={17} /></button>
          <button
            type="button"
            onClick={runPrimaryAction}
            aria-label={primaryLabel}
            className="mt-3 flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/6 text-zinc-300 hover:bg-white/10 hover:text-white"
          >
            <Plus size={18} />
          </button>
          <div className="muse-sidebar-footer mt-auto"><ApiKeySettings compact /></div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col px-4 py-5">
          <div className="flex items-start justify-between px-1">
            <div>
              <p className="text-xl font-semibold tracking-tight text-white">Muse</p>
              <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-zinc-600">Design Companion</p>
            </div>
            <button
              type="button"
              onClick={() => props.onCollapsedChange(true)}
              aria-label="折叠历史记录"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-zinc-400 hover:bg-white/8 hover:text-white"
            >
              <ChevronsLeft size={18} />
            </button>
          </div>
          <nav className="mt-6 grid grid-cols-2 gap-1 rounded-xl border border-white/6 bg-white/[0.025] p-1">
            <button type="button" onClick={() => props.onWorkspaceChange("conversation")} className={`muse-radius-field flex h-9 items-center justify-center gap-2 text-xs ${props.workspace === "conversation" ? "bg-white/10 text-white shadow-sm" : "text-zinc-500 hover:bg-white/6 hover:text-zinc-200"}`}><MessageSquare size={15} />对话</button>
            <button type="button" onClick={() => props.onWorkspaceChange("library")} className={`muse-radius-field flex h-9 items-center justify-center gap-2 text-xs ${props.workspace === "library" ? "bg-white/10 text-white shadow-sm" : "text-zinc-500 hover:bg-white/6 hover:text-zinc-200"}`}><Images size={15} />灵感库</button>
          </nav>
          {props.workspace === "library" ? (
            <div className="mt-3 min-h-0 flex flex-1 flex-col">
              <LibrarySidebarNavigation
                sources={props.library.sources}
                selection={props.library.selection}
                viewCounts={props.library.viewCounts}
                onAddLibrary={props.onAddLibrary}
                onUploadImages={props.library.uploadImages}
                onMoveAsset={props.library.moveAsset}
                uploading={props.library.uploading}
                onSelectSystemView={props.library.selectSystemView}
                onSelectLibrary={props.library.selectLibrary}
              />
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={runPrimaryAction}
                className="muse-radius-field mt-3 flex h-10 items-center justify-center gap-2 border border-white/8 bg-white/5 text-sm text-zinc-200 hover:bg-white/9"
              >
                <Plus size={17} />{primaryLabel}
              </button>
              <div className="muse-sidebar-scrollbar mt-5 min-h-0 flex-1 overflow-y-auto pr-1">
                {groups.map((group) => (
                  <section key={group.label} className="mb-5">
                    <h2 className="mb-1.5 px-3 text-[11px] font-medium text-zinc-600">{group.label}</h2>
                    <div className="space-y-1">
                      {group.sessions.map((session) => (
                        <SessionHistoryItem
                          key={session.id}
                          session={session}
                          active={session.id === props.activeSessionId}
                          onSelect={() => props.onSelect(session.id)}
                          onRename={(title) => props.onRename(session.id, title)}
                          onDelete={() => props.onDelete(session.id)}
                        />
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            </>
          )}
          <div className="muse-sidebar-footer shrink-0">
            <ApiKeySettings />
          </div>
        </div>
      )}
    </aside>
  );
}
