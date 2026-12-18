"use client";

import { FileText, GitBranch, Map, Microscope, Quote, Target } from "lucide-react";
import type { MuseSkillOutput } from "@/lib/brainstorm/types";

const outputMeta = {
  "research-plan": { label: "研究计划", icon: Microscope },
  "interview-analysis": { label: "证据与主题", icon: Quote },
  "journey-map": { label: "用户旅程图", icon: Map },
  "opportunity-tree": { label: "机会树", icon: GitBranch },
  prd: { label: "产品定义", icon: FileText },
} as const;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="border-t border-white/8 pt-4"><h3 className="text-xs font-medium uppercase tracking-[0.16em] text-zinc-500">{title}</h3><div className="mt-3">{children}</div></section>;
}

function StringList({ items }: { items: string[] }) {
  return <ul className="space-y-2 text-sm leading-6 text-zinc-300">{items.map((item) => <li key={item} className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-300/80" />{item}</li>)}</ul>;
}

function EvidenceRefs({ ids }: { ids: string[] }) {
  if (!ids.length) return null;
  return <p className="mt-2 text-[11px] text-cyan-200/60">证据引用：{ids.join("、")}</p>;
}

function ResearchPlan({ output }: { output: Extract<MuseSkillOutput, { kind: "research-plan" }> }) {
  return <div className="space-y-5">
    <Section title="研究目标"><p className="text-sm leading-6 text-zinc-300">{output.objective}</p></Section>
    <div className="grid gap-5 md:grid-cols-2"><Section title="研究问题"><StringList items={output.researchQuestions} /></Section><Section title="参与者"><p className="text-sm leading-6 text-zinc-300">{output.participants}</p></Section></div>
    <Section title="研究方法"><div className="grid gap-3 md:grid-cols-2">{output.methods.map((method) => <article key={method.name} className="muse-radius-field border border-white/8 bg-black/15 p-3"><p className="text-sm font-medium text-white">{method.name}</p><p className="mt-2 text-xs leading-5 text-zinc-400">{method.rationale}</p><p className="mt-2 text-xs text-zinc-500">样本：{method.sample}</p><p className="mt-1 text-xs text-zinc-500">产物：{method.artifact}</p></article>)}</div></Section>
    <div className="grid gap-5 md:grid-cols-2"><Section title="假设"><StringList items={output.hypotheses.length ? output.hypotheses : ["暂未提出关键假设"]} /></Section><Section title="成功标准"><StringList items={output.successCriteria} /></Section></div>
    {output.risks.length > 0 && <Section title="风险"><StringList items={output.risks} /></Section>}
  </div>;
}

function InterviewAnalysis({ output }: { output: Extract<MuseSkillOutput, { kind: "interview-analysis" }> }) {
  return <div className="space-y-5">
    <Section title="原始证据"><div className="space-y-3">{output.evidence.map((item) => <article key={item.id} className="muse-radius-field border border-white/8 bg-black/15 p-3"><p className="flex gap-2 text-sm leading-6 text-zinc-200"><Quote size={14} className="mt-1 shrink-0 text-violet-300" />{item.quote}</p><div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500"><span>来源：{item.source}</span><span>编码：{item.code}</span><span>可信度：{item.confidence}</span></div></article>)}</div></Section>
    <Section title="主题"><div className="grid gap-3 md:grid-cols-2">{output.themes.map((theme) => <article key={theme.name} className="muse-radius-field border border-white/8 bg-black/15 p-3"><p className="text-sm font-medium text-white">{theme.name}</p><p className="mt-2 text-sm leading-6 text-zinc-400">{theme.summary}</p><p className="mt-2 text-xs text-zinc-500">出现情况：{theme.frequency}</p><EvidenceRefs ids={theme.evidenceIds} />{theme.tension && <p className="mt-2 text-xs leading-5 text-amber-200/70">张力：{theme.tension}</p>}</article>)}</div></Section>
    <Section title="用户洞察"><div className="space-y-3">{output.insights.map((insight) => <article key={insight.statement} className="muse-radius-field border border-violet-300/15 bg-violet-400/5 p-3"><p className="text-sm leading-6 text-zinc-200">{insight.statement}</p><p className="mt-2 text-xs leading-5 text-zinc-400">设计含义：{insight.implication}</p><EvidenceRefs ids={insight.evidenceIds} /></article>)}</div></Section>
    {output.limitations.length > 0 && <Section title="研究限制"><StringList items={output.limitations} /></Section>}
  </div>;
}

function JourneyMap({ output }: { output: Extract<MuseSkillOutput, { kind: "journey-map" }> }) {
  return <div className="space-y-5">
    <div className="grid gap-5 md:grid-cols-2"><Section title="人物"><p className="text-sm leading-6 text-zinc-300">{output.persona}</p></Section><Section title="使用场景"><p className="text-sm leading-6 text-zinc-300">{output.scenario}</p></Section></div>
    <Section title="旅程阶段"><div className="muse-input-scrollbar flex snap-x gap-3 overflow-x-auto pb-2">{output.stages.map((stage) => <article key={stage.name} className="muse-radius-field min-w-[250px] max-w-[290px] shrink-0 snap-start border border-white/8 bg-black/15 p-4"><div className="flex items-start justify-between gap-3"><h4 className="text-sm font-medium text-white">{stage.name}</h4><span className="shrink-0 text-xs text-violet-200" aria-label={`情绪 ${stage.emotion} 分（满分 5 分）`}>{stage.emotion}/5</span></div><p className="mt-3 text-xs leading-5 text-zinc-500">目标：{stage.goal}</p><div className="mt-3"><p className="text-[11px] text-zinc-600">行为</p><StringList items={stage.actions} /></div><div className="mt-3"><p className="text-[11px] text-zinc-600">想法</p><p className="mt-1 text-xs leading-5 text-zinc-400">{stage.thoughts}</p></div>{stage.painPoints.length > 0 && <div className="mt-3"><p className="text-[11px] text-rose-200/60">痛点</p><p className="mt-1 text-xs leading-5 text-zinc-400">{stage.painPoints.join("；")}</p></div>}{stage.opportunities.length > 0 && <div className="mt-3"><p className="text-[11px] text-emerald-200/60">机会</p><p className="mt-1 text-xs leading-5 text-zinc-400">{stage.opportunities.join("；")}</p></div>}<EvidenceRefs ids={stage.evidenceIds} /></article>)}</div></Section>
    {output.keyMoments.length > 0 && <Section title="关键时刻"><StringList items={output.keyMoments} /></Section>}
    {output.assumptions.length > 0 && <Section title="待验证假设"><StringList items={output.assumptions} /></Section>}
  </div>;
}

function OpportunityTree({ output }: { output: Extract<MuseSkillOutput, { kind: "opportunity-tree" }> }) {
  return <div className="space-y-5">
    <Section title="结果目标"><div className="muse-radius-field flex items-start gap-3 border border-violet-300/20 bg-violet-400/8 p-4"><Target size={17} className="mt-0.5 shrink-0 text-violet-200" /><p className="text-sm leading-6 text-zinc-200">{output.outcome}</p></div></Section>
    <Section title="用户机会与验证路径"><div className="space-y-3">{output.opportunities.map((opportunity) => <article key={opportunity.id} className="muse-radius-field border border-white/8 bg-black/15 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h4 className="text-sm font-medium text-white">{opportunity.id} · {opportunity.title}</h4><span className="text-xs text-violet-200">证据可信度：{opportunity.confidence}</span></div><p className="mt-2 text-sm leading-6 text-zinc-400">用户需要：{opportunity.userNeed}</p><EvidenceRefs ids={opportunity.evidenceIds} />{opportunity.solutions.length > 0 && <div className="mt-4 grid gap-3 md:grid-cols-2">{opportunity.solutions.map((solution) => <div key={solution.id} className="muse-radius-field border border-white/6 bg-white/[0.025] p-3"><div className="flex items-start justify-between gap-2"><p className="text-sm font-medium text-zinc-200">{solution.title}</p><span className={`shrink-0 text-[11px] ${solution.priority === "高" ? "text-amber-200" : "text-zinc-500"}`}>{solution.priority}优先级</span></div><p className="mt-2 text-xs leading-5 text-zinc-400">待验证假设：{solution.hypothesis}</p><p className="mt-3 text-[11px] text-zinc-600">验证实验</p><p className="mt-1 text-xs leading-5 text-zinc-400">{solution.experiment}</p><p className="mt-3 text-[11px] text-zinc-600">成功指标</p><p className="mt-1 text-xs leading-5 text-zinc-400">{solution.metric}</p></div>)}</div>}</article>)}</div></Section>
    {output.assumptions.length > 0 && <Section title="待验证前提"><StringList items={output.assumptions} /></Section>}
  </div>;
}

function Prd({ output }: { output: Extract<MuseSkillOutput, { kind: "prd" }> }) {
  return <div className="space-y-5">
    <Section title="问题定义"><p className="text-sm leading-6 text-zinc-300">{output.problem}</p></Section>
    <div className="grid gap-5 md:grid-cols-2"><Section title="目标用户"><StringList items={output.users} /></Section><Section title="核心场景"><StringList items={output.scenarios} /></Section></div>
    <Section title="需求"><div className="space-y-3">{output.requirements.map((requirement) => <article key={requirement.id} className="muse-radius-field border border-white/8 bg-black/15 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h4 className="text-sm font-medium text-white">{requirement.title}</h4><span className="text-xs text-violet-200">{requirement.priority}</span></div><p className="mt-2 text-sm leading-6 text-zinc-400">{requirement.description}</p><div className="mt-3"><p className="text-[11px] text-zinc-600">验收标准</p><StringList items={requirement.acceptanceCriteria} /></div></article>)}</div></Section>
    <Section title="成功指标"><StringList items={output.successMetrics} /></Section>
    <div className="grid gap-5 md:grid-cols-2"><Section title="非目标"><StringList items={output.nonGoals.length ? output.nonGoals : ["暂未定义"]} /></Section><Section title="风险"><StringList items={output.risks.length ? output.risks : ["暂未定义"]} /></Section></div>
    {output.openQuestions.length > 0 && <Section title="未决问题"><StringList items={output.openQuestions} /></Section>}
  </div>;
}

export function SkillOutputCard({ output }: { output: MuseSkillOutput }) {
  const meta = outputMeta[output.kind];
  const Icon = meta.icon;
  return <section data-testid={`skill-output-${output.kind}`} className="muse-radius-panel mt-6 border border-cyan-300/15 bg-cyan-400/[0.035] p-5 backdrop-blur-xl">
    <header className="mb-5 flex items-start gap-3"><div className="muse-radius-field flex h-9 w-9 shrink-0 items-center justify-center border border-cyan-200/15 bg-cyan-300/8 text-cyan-200"><Icon size={17} /></div><div><p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-cyan-200/70">结构化工作成果</p><h2 className="mt-1 text-lg font-medium text-white">{output.title}</h2><p className="mt-1 text-xs text-zinc-500">{meta.label}</p></div></header>
    {output.kind === "research-plan" && <ResearchPlan output={output} />}
    {output.kind === "interview-analysis" && <InterviewAnalysis output={output} />}
    {output.kind === "journey-map" && <JourneyMap output={output} />}
    {output.kind === "opportunity-tree" && <OpportunityTree output={output} />}
    {output.kind === "prd" && <Prd output={output} />}
    <footer className="mt-5 border-t border-cyan-200/10 pt-4"><p className="text-xs text-cyan-100/70">下一步：<span className="text-zinc-300">{output.nextStep}</span></p></footer>
  </section>;
}
