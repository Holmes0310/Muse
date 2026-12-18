import type { MuseSkillId } from "./types";

export type MuseSkillDefinition = {
  id: MuseSkillId;
  label: string;
  description: string;
  methods: string[];
  phases: string[];
  outputLabel: string;
};

export const MUSE_SKILL_OPTIONS: ReadonlyArray<MuseSkillDefinition> = [
  {
    id: "brainstorm",
    label: "Brainstorm",
    description: "澄清目标、约束与设计方向",
    methods: ["structured-brainstorming"],
    phases: ["问题澄清", "背景与用户", "方向比较", "决策确认", "设计简报"],
    outputLabel: "设计简报",
  },
  {
    id: "research-plan",
    label: "研究计划",
    description: "明确研究目标、问题与验证路径",
    methods: ["research-plan", "identify-assumptions"],
    phases: ["研究目标", "研究问题", "假设", "方法与样本", "执行计划"],
    outputLabel: "研究计划",
  },
  {
    id: "interview-analysis",
    label: "访谈与反馈",
    description: "从访谈、问卷和反馈中提炼证据",
    methods: ["summarize-interview", "sentiment-analysis"],
    phases: ["导入证据", "初始编码", "主题聚类", "洞察推导", "研究限制"],
    outputLabel: "证据与主题",
  },
  {
    id: "journey-map",
    label: "用户旅程",
    description: "梳理阶段、触点、痛点与机会",
    methods: ["customer-journey-map"],
    phases: ["人物与场景", "阶段与目标", "行为与触点", "情绪与痛点", "机会点"],
    outputLabel: "用户旅程图",
  },
  {
    id: "opportunity-tree",
    label: "机会树",
    description: "连接产品目标、用户机会与实验",
    methods: ["opportunity-solution-tree", "prioritize-assumptions"],
    phases: ["结果目标", "机会识别", "证据与优先级", "解决方案", "实验设计"],
    outputLabel: "机会树",
  },
  {
    id: "prd",
    label: "产品定义",
    description: "沉淀需求、用户故事与产品方案",
    methods: ["create-prd", "user-stories", "prioritization-frameworks"],
    phases: ["问题定义", "用户与场景", "需求拆解", "成功指标", "风险与范围"],
    outputLabel: "产品需求文档",
  },
];

export function getMuseSkill(skill: MuseSkillId): MuseSkillDefinition {
  return MUSE_SKILL_OPTIONS.find((option) => option.id === skill) ?? MUSE_SKILL_OPTIONS[0];
}

export function buildMuseSkillContext(skill: MuseSkillId): string {
  const definition = getMuseSkill(skill);
  const instructions: Record<MuseSkillId, string> = {
    brainstorm: "继续使用结构化 Brainstorming，先理解目标、背景、用户、约束和成功标准，再比较方向并等待确认。",
    "research-plan": "围绕研究目标、研究问题、目标样本、研究方法、资料来源和验证路径推进。资料不足时优先补齐最关键的研究设计信息。",
    "interview-analysis": "以原始证据为中心分析访谈、问卷和反馈。提取原话、来源、编码、主题、反例和研究限制，明确区分事实、推断与假设。",
    "journey-map": "生成基于证据的用户旅程。关注阶段、用户目标、行为、触点、想法、情绪、痛点、关键时刻和机会点；没有证据的内容必须标记为假设。",
    "opportunity-tree": "使用 Outcome → Opportunities → Solutions → Experiments 组织分析。机会点必须连接到用户问题和证据，不要未经确认直接跳到功能方案。",
    prd: "帮助定义可执行的产品方案，逐步澄清问题、用户、场景、范围、需求、成功指标、风险和验收标准。信息不足时不要直接生成完整 PRD。",
  };

  const outputInstructions: Record<MuseSkillId, string> = {
    brainstorm: "继续使用通用 BrainstormState；只有在完整确认后生成 briefMarkdown，skillOutput 保持 null。",
    "research-plan": `当研究目标、问题和方法信息足够时，生成 skillOutput，kind 必须为 research-plan。字段必须包含：title、objective、researchQuestions、hypotheses、methods（每项含 name、rationale、sample、artifact）、participants、successCriteria、risks、nextStep。信息不足时 skillOutput 为 null。`,
    "interview-analysis": `只有收到访谈、问卷或反馈原文后才生成 skillOutput，kind 必须为 interview-analysis。字段必须包含：title、evidence（每项含 id、quote、source、code、confidence；confidence 只能是“高”“中”“低”）、themes（每项含 name、summary、evidenceIds、frequency、tension；frequency 必须是字符串，例如“3/4”）、insights（每项含 statement、evidenceIds、implication）、limitations、nextStep。不得编造原话；信息不足时 skillOutput 为 null。`,
    "journey-map": `当人物、场景和至少一个旅程阶段明确后生成 skillOutput，kind 必须为 journey-map。字段必须包含：title、persona、scenario、stages（每项含 name、goal、actions、touchpoints、thoughts、emotion 1-5、painPoints、opportunities、evidenceIds）、keyMoments、assumptions、nextStep。actions、touchpoints、painPoints、opportunities、evidenceIds、keyMoments、assumptions 即使只有一项也必须使用字符串数组。没有证据的内容放入 assumptions。`,
    "opportunity-tree": `当产品结果目标和至少一个用户机会明确后，在最外层生成 skillOutput，kind 必须为 opportunity-tree，绝不能放入 statePatch。字段必须包含：title、outcome、opportunities（每项含 id、title、userNeed、evidenceIds、confidence、solutions；solutions 每项含 id、title、hypothesis、priority、experiment、metric）、assumptions、nextStep。confidence 只能是“高”“中”“低”，priority 只能是“高”“中”“低”。先交付可执行的最小树：最多 3 个 opportunities，每个 opportunity 最多 1 个首选 solution；每个 solution 只写 1 个 experiment 和 1 个 metric。evidenceIds 只能引用用户已提供的证据编号；没有证据支持的判断写入 assumptions。solutions 全部是待验证假设，必须连接到机会，不要从功能直接倒推机会。message 只用 2-4 句概括结论，不要重复整棵树或解释 JSON。`,
    prd: `当问题、用户、场景和核心需求足够明确后生成 skillOutput，kind 必须为 prd。字段必须包含：title、problem、users、scenarios、requirements（每项含 id、title、description、priority 为必须/应该/可以、acceptanceCriteria）、successMetrics、nonGoals、risks、openQuestions、nextStep。信息不足时 skillOutput 为 null。`,
  };

  return `当前选定 Muse 能力：${definition.label}
能力说明：${definition.description}
底层方法：${definition.methods.join(", ")}
工作阶段：${definition.phases.join(" → ")}
结果类型：${definition.outputLabel}
本轮工作规则：${instructions[skill]}
结构化结果规则：${outputInstructions[skill]}`;
}
