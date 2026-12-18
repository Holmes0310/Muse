"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { ChatInput } from "@/components/assistant/ChatInput";
import { RotatingPrompts } from "@/components/assistant/RotatingPrompts";
import { StatusLabel } from "@/components/assistant/StatusLabel";
import { WaveformHero } from "@/components/assistant/WaveformHero";
import { InspirationDrawer } from "@/components/inspiration/InspirationDrawer";
import { CreateLibraryDialog } from "@/components/inspiration/CreateLibraryDialog";
import { InspirationLibraryView } from "@/components/inspiration/InspirationLibraryView";
import { RecommendationHint } from "@/components/inspiration/RecommendationHint";
import { useInspirationLibrary } from "@/components/inspiration/useInspirationLibrary";
import { useScreenshotCapture } from '@/components/inspiration/useScreenshotCapture';
import { ScreenshotCaptureToolbar } from '@/components/inspiration/ScreenshotCaptureToolbar';
import type { InspirationAsset } from '@/lib/inspiration/types';
import { rankLocalAssets } from "@/lib/inspiration/localRanker";
import { ConversationTimeline } from "./ConversationTimeline";
import { ConversationRail } from "./ConversationRail";
import { DesignBriefCard } from "./DesignBriefCard";
import { SkillOutputCard } from "./SkillOutputCard";
import { ResearchDataPanel } from "./ResearchDataPanel";
import { SessionActions } from "./SessionActions";
import { SessionSidebar } from "./SessionSidebar";
import { useMuseSession } from "./useMuseSession";
import { useOpeningGreeting } from "./useOpeningGreeting";

const EXAMPLE_PROMPTS = [
  "我想设计一个面向独立设计师的灵感管理工具",
  "帮我梳理作品集首页应该先讲什么",
  "我有两个产品方向，不知道该优先做哪一个",
  "帮我重新思考这个设计需求，而不是直接给答案",
];

function subscribeCompactViewport(listener: () => void) {
  const media = window.matchMedia('(max-width: 640px)');
  media.addEventListener('change', listener);
  return () => media.removeEventListener('change', listener);
}
const compactViewport = () => window.matchMedia('(max-width: 640px)').matches;

export function MuseShell({ initialWorkspace = 'conversation' }: { initialWorkspace?: 'conversation' | 'library' }) {
  const [sidebarOverride, setSidebarCollapsed] = useState<boolean | null>(null);
  const compact = useSyncExternalStore(subscribeCompactViewport, compactViewport, () => false);
  const sidebarCollapsed = sidebarOverride ?? compact;
  const [workspace, setWorkspace] = useState<"conversation" | "library">(initialWorkspace);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [irrelevantIds, setIrrelevantIds] = useState<Set<string>>(() => new Set());
  const library = useInspirationLibrary();
  const { refresh: refreshLibrary, selectLibrary } = library;
  const onCaptureSaved = useCallback(async (asset: InspirationAsset, first: boolean) => {
    await refreshLibrary();
    if (first) selectLibrary(asset.sourceId);
  }, [refreshLibrary, selectLibrary]);
  const capture = useScreenshotCapture(onCaptureSaved);
  const stopGreeting = useOpeningGreeting();
  const {
    session,
    activeSessionId,
    summaries,
    appState,
    error,
    submit,
    stop,
    createSession,
    switchSession,
    renameSession,
    deleteSession,
    setModel,
    setSkill,
    setAcceptedAnswer,
    addInspirationReference,
    importResearchData,
    clearResearchData,
  } = useMuseSession();
  const submitMessage: typeof submit = (text, attachments) => {
    stopGreeting();
    return submit(text, attachments);
  };
  const hasMessages = session.messages.length > 0;
  const busy = appState === "thinking" || appState === "speaking";
  const researchImport = ["interview-analysis", "journey-map", "opportunity-tree"].includes(session.skill)
    ? importResearchData
    : undefined;
  const recommendationQuery = useMemo(() => [
    session.brainstorm.objective,
    ...session.brainstorm.context,
    ...session.brainstorm.scenarios,
    ...session.brainstorm.constraints,
    [...session.messages].reverse().find((message) => message.role === "user")?.content,
  ].filter(Boolean).join(" "), [session]);
  const recommendationItems = useMemo(() => rankLocalAssets({
    query: recommendationQuery,
    assets: library.assets.filter((asset) => library.sources.some((source) => source.id === asset.sourceId)),
    analyses: new Map(library.analyses.map((analysis) => [analysis.assetId, analysis])),
    irrelevantAssetIds: irrelevantIds,
    limit: 6,
  }), [irrelevantIds, library.analyses, library.assets, library.sources, recommendationQuery]);
  useEffect(() => {
    if (!recommendationItems.length && drawerOpen) setDrawerOpen(false);
  }, [drawerOpen, recommendationItems.length]);

  return (
    <div className="muse-app" data-sidebar-collapsed={sidebarCollapsed} data-workspace={workspace}>
      <SessionSidebar
        collapsed={sidebarCollapsed}
        activeSessionId={activeSessionId}
        summaries={summaries}
        onCollapsedChange={setSidebarCollapsed}
        onCreate={createSession}
        onSelect={switchSession}
        onRename={renameSession}
        onDelete={deleteSession}
        workspace={workspace}
        onWorkspaceChange={(next) => { setWorkspace(next); setDrawerOpen(false); if (next === 'library' && window.matchMedia('(max-width: 640px)').matches) setSidebarCollapsed(true); }}
        onAddLibrary={library.openCreateDialog}
        library={library}
      />
      <main className="muse-root muse-main relative z-10 flex w-full flex-col px-8 pb-8 pt-4">
        {workspace === 'conversation' && capture.phase !== 'idle' && <ScreenshotCaptureToolbar capture={capture} compact onOpenLibrary={() => setWorkspace('library')} />}
        {workspace === "conversation" && !hasMessages && <header className="flex min-h-10 items-center justify-end">
          <SessionActions model={session.model} onModelChange={setModel} />
        </header>}

      {workspace === "library" ? <InspirationLibraryView library={library} captureControls={<ScreenshotCaptureToolbar capture={capture} />} /> : !hasMessages ? (
        <section className="relative flex min-h-[680px] flex-1 items-center justify-center overflow-hidden">
          <div className="muse-hero-stage relative flex min-h-[680px] w-full max-w-[1120px] flex-col items-center justify-center">
            <div className="muse-hero-wave pointer-events-none absolute top-[-12%] left-1/2 h-[72%] w-full max-w-[1120px] -translate-x-1/2">
              <WaveformHero appState={appState} />
            </div>
            <div className="muse-hero-copy relative mt-28 w-full max-w-[1040px] text-center">
              {appState === "idle" || appState === "error" ? (
                <><p className="mb-5 text-xs uppercase tracking-[0.28em] text-zinc-500">从一个真实的设计问题开始</p><RotatingPrompts prompts={EXAMPLE_PROMPTS} onSelect={submitMessage} /></>
              ) : <StatusLabel appState={appState} />}
            </div>
            <div className="muse-hero-input relative mt-12 w-full max-w-[672px]">
              <ChatInput busy={busy} skill={session.skill} onSkillChange={setSkill} onSubmit={submitMessage} onStop={stop} onResearchImport={researchImport} />
              {session.researchData && <div className="mt-6 w-full max-w-3xl text-left"><ResearchDataPanel data={session.researchData} onClear={clearResearchData} /></div>}
              {error && <p className="mt-3 text-center text-sm text-rose-300">{error}</p>}
            </div>
          </div>
        </section>
      ) : (
        <section className="muse-conversation-layout grid min-h-0 flex-1 gap-6 pt-2 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="muse-conversation-scroll min-h-0 overflow-y-auto pb-32 pt-6">
            <div className="mx-auto w-full max-w-3xl">
            <ConversationTimeline messages={session.messages} thinking={appState === "thinking"} acceptedAnswerIds={session.acceptedAnswerIds} onAcceptedChange={setAcceptedAnswer} />
            {session.researchData && <ResearchDataPanel data={session.researchData} onClear={clearResearchData} />}
            {session.briefMarkdown && <DesignBriefCard markdown={session.briefMarkdown} />}
            {session.skillOutput && <SkillOutputCard output={session.skillOutput} />}
            {error && <p className="muse-radius-card mt-4 border border-rose-300/15 bg-rose-400/5 px-4 py-3 text-sm text-rose-300">{error}</p>}
            </div>
          </div>
          <ConversationRail model={session.model} onModelChange={setModel} appState={appState} brainstorm={session.brainstorm} skill={session.skill} />
        </section>
      )}

        {workspace === "conversation" && hasMessages && <div className="muse-composer fixed right-0 bottom-0 z-30 border-t border-white/5 bg-black/55 px-8 py-3 backdrop-blur-2xl"><div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]"><div className="mx-auto w-full max-w-3xl"><ChatInput busy={busy} skill={session.skill} onSkillChange={setSkill} onSubmit={submitMessage} onStop={stop} onResearchImport={researchImport} /></div><div className="hidden lg:block" aria-hidden="true" /></div></div>}
      </main>
      {workspace === "conversation" && hasMessages && !drawerOpen && <RecommendationHint count={recommendationItems.length} onOpen={() => setDrawerOpen(true)} />}
      <InspirationDrawer
        open={workspace === "conversation" && drawerOpen}
        items={recommendationItems}
        sources={library.sources}
        onClose={() => setDrawerOpen(false)}
        onOpen={(assetId) => void library.markAssetUsed(assetId)}
        onUse={(item) => {
          void library.markAssetUsed(item.asset.id);
          addInspirationReference({ assetId: item.asset.id, fileName: item.asset.fileName, reason: item.reason });
          void library.repository.saveFeedback({ id: crypto.randomUUID(), assetId: item.asset.id, sessionId: session.id, action: "used", requirementSnapshot: recommendationQuery, createdAt: new Date().toISOString() });
        }}
        onIrrelevant={(item) => {
          setIrrelevantIds((current) => new Set(current).add(item.asset.id));
          void library.repository.saveFeedback({ id: crypto.randomUUID(), assetId: item.asset.id, sessionId: session.id, action: "irrelevant", requirementSnapshot: recommendationQuery, createdAt: new Date().toISOString() });
        }}
      />
      <CreateLibraryDialog
        open={library.createDialogOpen}
        supported={library.supported}
        pendingDirectory={library.pendingDirectory}
        creationError={library.creationError}
        onChooseDirectory={library.choosePendingDirectory}
        onCreate={library.createLibrary}
        onSelectExisting={(sourceId) => {
          library.selectLibrary(sourceId);
          library.closeCreateDialog();
        }}
        onClose={library.closeCreateDialog}
      />
    </div>
  );
}
