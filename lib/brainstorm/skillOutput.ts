import { z } from "zod";

const evidenceIdSchema = z.array(z.string().min(1)).default([]);
const confidenceSchema = z.preprocess((value) => {
  if (typeof value !== "string") return value;
  const normalized = value.trim().toLowerCase();
  if (normalized.includes("高") || normalized.includes("high")) return "高";
  if (normalized.includes("中") || normalized.includes("medium")) return "中";
  if (normalized.includes("低") || normalized.includes("low")) return "低";
  return value;
}, z.enum(["高", "中", "低"]));
const frequencySchema = z.preprocess(
  (value) => typeof value === "number" ? String(value) : value,
  z.string().min(1)
);
const stringListSchema = z.preprocess(
  (value) => typeof value === "string" ? [value] : value,
  z.array(z.string().min(1))
);
const requiredStringListSchema = z.preprocess(
  (value) => typeof value === "string" ? [value] : value,
  z.array(z.string().min(1)).min(1)
);

export const researchPlanOutputSchema = z.object({
  kind: z.literal("research-plan"),
  title: z.string().min(1),
  objective: z.string().min(1),
  researchQuestions: z.array(z.string().min(1)).min(1),
  hypotheses: z.array(z.string().min(1)).default([]),
  methods: z.array(z.object({
    name: z.string().min(1),
    rationale: z.string().min(1),
    sample: z.string().min(1),
    artifact: z.string().min(1),
  })).min(1),
  participants: z.string().min(1),
  successCriteria: z.array(z.string().min(1)).min(1),
  risks: z.array(z.string().min(1)).default([]),
  nextStep: z.string().min(1),
});

export const interviewAnalysisOutputSchema = z.object({
  kind: z.literal("interview-analysis"),
  title: z.string().min(1),
  evidence: z.array(z.object({
    id: z.string().min(1),
    quote: z.string().min(1),
    source: z.string().min(1),
    code: z.string().min(1),
    confidence: confidenceSchema,
  })).min(1),
  themes: z.array(z.object({
    name: z.string().min(1),
    summary: z.string().min(1),
    evidenceIds: evidenceIdSchema,
    frequency: frequencySchema,
    tension: z.string().nullable().default(null),
  })).min(1),
  insights: z.array(z.object({
    statement: z.string().min(1),
    evidenceIds: evidenceIdSchema,
    implication: z.string().min(1),
  })).min(1),
  limitations: z.array(z.string().min(1)).default([]),
  nextStep: z.string().min(1),
});

export const journeyMapOutputSchema = z.object({
  kind: z.literal("journey-map"),
  title: z.string().min(1),
  persona: z.string().min(1),
  scenario: z.string().min(1),
  stages: z.array(z.object({
    name: z.string().min(1),
    goal: z.string().min(1),
    actions: requiredStringListSchema,
    touchpoints: stringListSchema.default([]),
    thoughts: z.string().min(1),
    emotion: z.number().min(1).max(5),
    painPoints: stringListSchema.default([]),
    opportunities: stringListSchema.default([]),
    evidenceIds: evidenceIdSchema,
  })).min(1),
  keyMoments: stringListSchema.default([]),
  assumptions: stringListSchema.default([]),
  nextStep: z.string().min(1),
});

const solutionSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  hypothesis: z.string().min(1).default("该方案能有效缓解对应用户机会，仍待验证。"),
  priority: z.enum(["高", "中", "低"]).default("中"),
  experiment: z.string().min(1),
  metric: z.string().min(1),
});

export const opportunityTreeOutputSchema = z.object({
  kind: z.literal("opportunity-tree"),
  title: z.string().min(1),
  outcome: z.string().min(1),
  opportunities: z.array(z.object({
    id: z.string().min(1),
    title: z.string().min(1),
    userNeed: z.string().min(1),
    evidenceIds: evidenceIdSchema,
    confidence: z.enum(["高", "中", "低"]),
    solutions: z.array(solutionSchema).default([]),
  })).min(1),
  assumptions: z.array(z.string().min(1)).default([]),
  nextStep: z.string().min(1),
});

export const prdOutputSchema = z.object({
  kind: z.literal("prd"),
  title: z.string().min(1),
  problem: z.string().min(1),
  users: z.array(z.string().min(1)).min(1),
  scenarios: z.array(z.string().min(1)).min(1),
  requirements: z.array(z.object({
    id: z.string().min(1),
    title: z.string().min(1),
    description: z.string().min(1),
    priority: z.enum(["必须", "应该", "可以"]),
    acceptanceCriteria: z.array(z.string().min(1)).min(1),
  })).min(1),
  successMetrics: z.array(z.string().min(1)).min(1),
  nonGoals: z.array(z.string().min(1)).default([]),
  risks: z.array(z.string().min(1)).default([]),
  openQuestions: z.array(z.string().min(1)).default([]),
  nextStep: z.string().min(1),
});

export const skillOutputSchema = z.discriminatedUnion("kind", [
  researchPlanOutputSchema,
  interviewAnalysisOutputSchema,
  journeyMapOutputSchema,
  opportunityTreeOutputSchema,
  prdOutputSchema,
]);

export type ResearchPlanOutput = z.infer<typeof researchPlanOutputSchema>;
export type InterviewAnalysisOutput = z.infer<typeof interviewAnalysisOutputSchema>;
export type JourneyMapOutput = z.infer<typeof journeyMapOutputSchema>;
export type OpportunityTreeOutput = z.infer<typeof opportunityTreeOutputSchema>;
export type PrdOutput = z.infer<typeof prdOutputSchema>;
export type MuseSkillOutput = z.infer<typeof skillOutputSchema>;
