export type BrainstormDepth = "quick" | "scoped" | "system";

export type BrainstormStage =
  | "intent"
  | "context"
  | "audience"
  | "constraints"
  | "success"
  | "directions"
  | "decision"
  | "design"
  | "brief";

export type ConfirmationStatus =
  | "unconfirmed"
  | "proposed"
  | "confirmed"
  | "rejected";

export type MuseModel = "deepseek-v4-pro" | "deepseek-v4-flash" | "qwen3.6-flash";

export type MuseSkillId =
  | "brainstorm"
  | "research-plan"
  | "interview-analysis"
  | "journey-map"
  | "opportunity-tree"
  | "prd";

export type MuseRole = "user" | "assistant";

export type MuseAttachment = {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: "image" | "document";
  extractedText: string | null;
  createdAt: string;
};

export type MuseMessage = {
  id: string;
  role: MuseRole;
  content: string;
  createdAt: string;
  attachments?: MuseAttachment[];
};

export type Direction = {
  id: string;
  title: string;
  summary: string;
  strengths: string[];
  risks: string[];
  bestFor: string;
};

export type BrainstormState = {
  version: 1;
  depth: BrainstormDepth;
  stage: BrainstormStage;
  objective: string | null;
  context: string[];
  audience: string[];
  scenarios: string[];
  constraints: string[];
  successCriteria: string[];
  assumptions: string[];
  contradictions: string[];
  directions: Direction[];
  recommendedDirectionId: string | null;
  decisionStatus: ConfirmationStatus;
  confirmedDecisions: string[];
  openQuestions: string[];
  nextAction: string | null;
  workflowPhase: string;
  workflowStep: number;
  workflowTotal: number;
};

export type BrainstormStatePatch = Partial<Omit<BrainstormState, "version">>;

export type { MuseSkillOutput } from "./skillOutput";
import type { MuseSkillOutput } from "./skillOutput";
import type { ResearchData } from "../research/data";

export type MuseTurnResponse = {
  message: string;
  question: string | null;
  statePatch: BrainstormStatePatch;
  confirmation: {
    required: boolean;
    subject: string | null;
  };
  briefReady: boolean;
  briefMarkdown: string | null;
  skillOutput: MuseSkillOutput | null;
};

export type InspirationReference = {
  assetId: string;
  fileName: string;
  reason: string;
  attachedAt: string;
};

export type MuseSession = {
  version: 1;
  id: string;
  model: MuseModel;
  skill: MuseSkillId;
  messages: MuseMessage[];
  brainstorm: BrainstormState;
  briefMarkdown: string | null;
  skillOutput: MuseSkillOutput | null;
  researchData: ResearchData | null;
  inspirationReferences: InspirationReference[];
  acceptedAnswerIds: string[];
  createdAt: string;
  updatedAt: string;
};

export type MuseSessionSummary = {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  skill: MuseSkillId;
};

export type MuseSessionStore = {
  version: 2;
  activeSessionId: string;
  sessionOrder: string[];
  sessions: Record<string, MuseSession>;
  titles: Record<string, string>;
};

export function createInitialBrainstormState(skill: MuseSkillId = "brainstorm"): BrainstormState {
  const firstPhaseBySkill: Record<MuseSkillId, string> = {
    brainstorm: "问题澄清",
    "research-plan": "研究目标",
    "interview-analysis": "导入证据",
    "journey-map": "人物与场景",
    "opportunity-tree": "结果目标",
    prd: "问题定义",
  };
  return {
    version: 1,
    depth: "quick",
    stage: "intent",
    objective: null,
    context: [],
    audience: [],
    scenarios: [],
    constraints: [],
    successCriteria: [],
    assumptions: [],
    contradictions: [],
    directions: [],
    recommendedDirectionId: null,
    decisionStatus: "unconfirmed",
    confirmedDecisions: [],
    openQuestions: [],
    nextAction: null,
    workflowPhase: firstPhaseBySkill[skill],
    workflowStep: 1,
    workflowTotal: 5,
  };
}

export function createEmptyMuseSession(): MuseSession {
  const now = new Date().toISOString();
  return {
    version: 1,
    id: crypto.randomUUID(),
    model: "deepseek-v4-pro",
    skill: "brainstorm",
    messages: [],
    brainstorm: createInitialBrainstormState("brainstorm"),
    briefMarkdown: null,
    skillOutput: null,
    researchData: null,
    inspirationReferences: [],
    acceptedAnswerIds: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function createEmptyMuseSessionStore(): MuseSessionStore {
  const session = createEmptyMuseSession();
  return {
    version: 2,
    activeSessionId: session.id,
    sessionOrder: [session.id],
    sessions: { [session.id]: session },
    titles: {},
  };
}
