"use client";

import { StatusLabel } from "@/components/assistant/StatusLabel";
import { WaveformHero } from "@/components/assistant/WaveformHero";
import type { AppState } from "@/components/assistant/types";
import type { BrainstormState, MuseModel, MuseSkillId } from "@/lib/brainstorm/types";
import { getMuseSkill } from "@/lib/brainstorm/skills";
import { ModelPicker } from "./ModelPicker";

export function ConversationRail({
  model,
  onModelChange,
  appState,
  brainstorm,
  skill,
}: {
  model: MuseModel;
  onModelChange: (model: MuseModel) => void;
  appState: AppState;
  brainstorm: BrainstormState;
  skill: MuseSkillId;
}) {
  const workflow = getMuseSkill(skill);
  return (
    <aside data-testid="conversation-rail" className="muse-conversation-rail sticky top-0 hidden min-h-0 shrink-0 flex-col gap-4 self-start lg:flex">
      <div className="shrink-0"><ModelPicker model={model} onModelChange={onModelChange} /></div>
      <div className="muse-radius-panel muse-rail-wave relative min-h-0 shrink-0 overflow-hidden border border-white/5 bg-black/15">
        <WaveformHero appState={appState} />
        <div className="absolute inset-x-0 bottom-5 text-center"><StatusLabel appState={appState} /></div>
      </div>
      <div className="muse-radius-card shrink-0 border border-white/8 bg-black/20 p-4 text-xs leading-6 text-zinc-400">
        <p className="font-medium text-zinc-200">{workflow.label} · {brainstorm.workflowPhase}</p>
        <p>阶段：{brainstorm.workflowStep}/{brainstorm.workflowTotal}</p>
        <p>Brainstorm 状态：{brainstorm.stage}</p>
        <p>{brainstorm.nextAction ?? "Muse 正在逐步理解你的设计目标。"}</p>
      </div>
    </aside>
  );
}
