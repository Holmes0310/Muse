import { z } from "zod";
import type {
  BrainstormStatePatch,
  MuseSession,
  MuseSessionStore,
  MuseTurnResponse,
  MuseSkillId,
} from "./types";
import { skillOutputSchema } from "./skillOutput";
import { researchDataSchema } from "../research/data";

const directionSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().min(1),
  strengths: z.array(z.string().min(1)),
  risks: z.array(z.string().min(1)),
  bestFor: z.string().min(1),
});

const brainstormStateSchema = z.object({
  version: z.literal(1),
  depth: z.enum(["quick", "scoped", "system"]),
  stage: z.enum([
    "intent",
    "context",
    "audience",
    "constraints",
    "success",
    "directions",
    "decision",
    "design",
    "brief",
  ]),
  objective: z.string().nullable(),
  context: z.array(z.string()),
  audience: z.array(z.string()),
  scenarios: z.array(z.string()),
  constraints: z.array(z.string()),
  successCriteria: z.array(z.string()),
  assumptions: z.array(z.string()),
  contradictions: z.array(z.string()),
  directions: z.array(directionSchema).max(3),
  recommendedDirectionId: z.string().nullable(),
  decisionStatus: z.enum(["unconfirmed", "proposed", "confirmed", "rejected"]),
  confirmedDecisions: z.array(z.string()),
  openQuestions: z.array(z.string()),
  nextAction: z.string().nullable(),
  workflowPhase: z.string().min(1).default("问题澄清"),
  workflowStep: z.number().int().min(1).default(1),
  workflowTotal: z.number().int().min(1).default(5),
});

const statePatchSchema = brainstormStateSchema.omit({ version: true }).partial().strict();

const museTurnSchema = z
  .object({
    message: z.string().min(1),
    question: z.string().min(1).nullable().default(null),
    statePatch: z.unknown().default({}),
    confirmation: z
      .object({
        required: z.boolean().default(false),
        subject: z.string().min(1).nullable().default(null),
      })
      .default({ required: false, subject: null }),
    briefReady: z.boolean().default(false),
    briefMarkdown: z.string().min(1).nullable().default(null),
    // Keep the conversational envelope valid even when a generated card is incomplete.
    skillOutput: z.unknown().nullable().default(null),
  })
  .strict();

const museMessageSchema = z.object({
  id: z.string().min(1),
  role: z.enum(["user", "assistant"]),
  content: z.string(),
  createdAt: z.string().min(1),
  attachments: z.array(z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    mimeType: z.string().min(1),
    size: z.number().nonnegative(),
    kind: z.enum(["image", "document"]),
    extractedText: z.string().nullable(),
    createdAt: z.string().min(1),
  })).default([]),
});

const inspirationReferenceSchema = z.object({
  assetId: z.string().min(1),
  fileName: z.string().min(1),
  reason: z.string().min(1),
  attachedAt: z.string().min(1),
});

const museSessionBaseSchema = z.object({
  version: z.literal(1),
  id: z.string().min(1),
  model: z.enum(["deepseek-v4-pro", "deepseek-v4-flash", "qwen3.6-flash"]),
  skill: z.enum([
    "brainstorm",
    "research-plan",
    "interview-analysis",
    "journey-map",
    "opportunity-tree",
    "prd",
  ]).default("brainstorm"),
  messages: z.array(museMessageSchema),
  brainstorm: brainstormStateSchema,
  briefMarkdown: z.string().nullable(),
  skillOutput: skillOutputSchema.nullable().default(null),
  researchData: researchDataSchema.nullable().default(null),
  inspirationReferences: z.array(inspirationReferenceSchema).max(6).default([]),
  acceptedAnswerIds: z.array(z.string().min(1)).default([]),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});

export const museSessionSchema: z.ZodType<MuseSession> = museSessionBaseSchema;
export const museSessionV1Schema = museSessionBaseSchema.omit({ createdAt: true });

export const museSessionStoreSchema: z.ZodType<MuseSessionStore> = z.object({
  version: z.literal(2),
  activeSessionId: z.string().min(1),
  sessionOrder: z.array(z.string().min(1)),
  sessions: z.record(z.string(), museSessionSchema),
  titles: z.record(z.string(), z.string()),
});

export function parseMuseTurn(input: unknown, skill?: MuseSkillId): MuseTurnResponse {
  const parsed = museTurnSchema.parse(input);
  const patch = statePatchSchema.safeParse(parsed.statePatch);
  const output = skillOutputSchema.safeParse(parsed.skillOutput);
  const skillOutput = output.success && skill !== "brainstorm" && output.data.kind === skill
    ? output.data
    : null;

  return {
    ...parsed,
    statePatch: patch.success ? patch.data : {},
    skillOutput,
  };
}

export function parseBrainstormStatePatch(input: unknown): BrainstormStatePatch {
  return statePatchSchema.parse(input);
}

export function parseMuseSession(input: unknown): MuseSession {
  return museSessionSchema.parse(input);
}

export function parseMuseSessionStore(input: unknown): MuseSessionStore {
  return museSessionStoreSchema.parse(input);
}
