import { describe, expect, it } from "vitest";
import { buildMuseSkillContext } from "./skills";
import { parseMuseTurn } from "./schema";

const baseTurn = {
  message: "已完成初步整理。",
  question: null,
  statePatch: {},
  confirmation: { required: false, subject: null },
  briefReady: false,
  briefMarkdown: null,
};

describe("skill workflows", () => {
  it("parses a research plan as a dedicated structured result", () => {
    const result = parseMuseTurn({
      ...baseTurn,
      skillOutput: {
        kind: "research-plan",
        title: "独立设计师灵感工具研究计划",
        objective: "验证设计师如何整理和复用灵感",
        researchQuestions: ["他们如何找回旧灵感？"],
        hypotheses: ["标签不是主要检索方式"],
        methods: [{ name: "半结构访谈", rationale: "理解真实行为", sample: "6 位设计师", artifact: "访谈纪要" }],
        participants: "有持续灵感收集习惯的独立设计师",
        successCriteria: ["得到三个可验证的行为模式"],
        risks: ["样本集中在熟人圈"],
        nextStep: "先招募两位受访者做试访",
      },
    }, "research-plan");

    expect(result.skillOutput?.kind).toBe("research-plan");
    expect(result.skillOutput?.nextStep).toContain("招募");
  });

  it("keeps the text response when a result belongs to another mode", () => {
    const result = parseMuseTurn({
      ...baseTurn,
      skillOutput: {
        kind: "journey-map",
        title: "旅程",
        persona: "设计师",
        scenario: "整理灵感",
        stages: [{ name: "开始", goal: "找到灵感", actions: ["搜索"], thoughts: "希望快一点", emotion: 3, touchpoints: [], painPoints: [], opportunities: [], evidenceIds: [] }],
        keyMoments: [],
        assumptions: [],
        nextStep: "补充证据",
      },
    }, "research-plan");

    expect(result.message).toBe(baseTurn.message);
    expect(result.skillOutput).toBeNull();
  });

  it("keeps the text response when a structured result is incomplete", () => {
    const result = parseMuseTurn({
      ...baseTurn,
      skillOutput: {
        kind: "journey-map",
        title: "旅程",
        persona: "设计师",
      },
    }, "journey-map");

    expect(result.message).toBe(baseTurn.message);
    expect(result.skillOutput).toBeNull();
  });

  it("normalizes common interview confidence and frequency variants", () => {
    const result = parseMuseTurn({
      ...baseTurn,
      skillOutput: {
        kind: "interview-analysis",
        title: "访谈分析",
        evidence: [{
          id: "E1",
          quote: "翻文件夹要十几分钟",
          source: "P2",
          code: "检索低效",
          confidence: "高（直接引语）",
        }],
        themes: [{
          name: "检索困难",
          summary: "用户难以找回旧图",
          evidenceIds: ["E1"],
          frequency: 1,
          tension: null,
        }],
        insights: [{
          statement: "用户需要更低成本的检索方式",
          evidenceIds: ["E1"],
          implication: "验证语义搜索",
        }],
        limitations: ["样本量小"],
        nextStep: "补充访谈",
      },
    }, "interview-analysis");

    expect(result.skillOutput?.kind).toBe("interview-analysis");
    if (result.skillOutput?.kind === "interview-analysis") {
      expect(result.skillOutput.evidence[0].confidence).toBe("高");
      expect(result.skillOutput.themes[0].frequency).toBe("1");
    }
  });

  it("normalizes single journey-map values into list fields", () => {
    const result = parseMuseTurn({
      ...baseTurn,
      skillOutput: {
        kind: "journey-map",
        title: "灵感检索旅程",
        persona: "独立设计师",
        scenario: "寻找登录页参考",
        stages: [{
          name: "检索",
          goal: "找到合适参考",
          actions: "输入审美描述",
          touchpoints: "搜索框",
          thoughts: "希望系统理解我的感觉",
          emotion: 2,
          painPoints: "标签无法理解审美词",
          opportunities: "支持自然语言检索",
          evidenceIds: ["E4"],
        }],
        keyMoments: [],
        assumptions: [],
        nextStep: "验证检索任务",
      },
    }, "journey-map");

    expect(result.skillOutput?.kind).toBe("journey-map");
    if (result.skillOutput?.kind === "journey-map") {
      expect(result.skillOutput.stages[0].actions).toEqual(["输入审美描述"]);
      expect(result.skillOutput.stages[0].opportunities).toEqual(["支持自然语言检索"]);
    }
  });

  it("describes the independent phase sequence in the model context", () => {
    const context = buildMuseSkillContext("journey-map");
    expect(context).toContain("人物与场景 → 阶段与目标 → 行为与触点");
    expect(context).toContain("kind 必须为 journey-map");
  });

  it("keeps opportunity-tree experiments connected to hypotheses and priorities", () => {
    const result = parseMuseTurn({
      ...baseTurn,
      skillOutput: {
        kind: "opportunity-tree",
        title: "机会树",
        outcome: "缩短就医决策时间",
        opportunities: [{
          id: "O1", title: "判断紧急程度", userNeed: "快速判断是否需要急诊", evidenceIds: ["E1"], confidence: "高",
          solutions: [{ id: "S1", title: "分诊问答", hypothesis: "结构化问答能降低犹豫", priority: "高", experiment: "测试交互原型", metric: "完成时间" }],
        }],
        assumptions: ["需要验证用户是否愿意完成问答"],
        nextStep: "招募用户测试",
      },
    }, "opportunity-tree");

    expect(result.skillOutput?.kind).toBe("opportunity-tree");
    if (result.skillOutput?.kind === "opportunity-tree") {
      expect(result.skillOutput.opportunities[0].solutions[0].priority).toBe("高");
      expect(result.skillOutput.assumptions).toHaveLength(1);
    }
  });

  it("keeps a valid opportunity tree when the optional state patch is invalid", () => {
    const result = parseMuseTurn({
      ...baseTurn,
      statePatch: {
        evidence: ["E1"],
        directions: [{ id: "O1", title: "判断紧急程度" }],
      },
      skillOutput: {
        kind: "opportunity-tree",
        title: "机会树",
        outcome: "缩短就医决策时间",
        opportunities: [{
          id: "O1",
          title: "判断紧急程度",
          userNeed: "快速判断是否需要急诊",
          evidenceIds: ["E1"],
          confidence: "高",
          solutions: [{
            id: "S1",
            title: "分诊问答",
            hypothesis: "结构化问答能降低犹豫",
            priority: "高",
            experiment: "测试交互原型",
            metric: "完成时间",
          }],
        }],
        assumptions: [],
        nextStep: "招募用户测试",
      },
    }, "opportunity-tree");

    expect(result.statePatch).toEqual({});
    expect(result.skillOutput?.kind).toBe("opportunity-tree");
  });
});
