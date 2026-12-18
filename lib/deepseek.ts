import { buildBrainstormContext, MUSE_BRAINSTORM_SYSTEM_PROMPT } from "./brainstorm/prompt";
import { buildMuseSkillContext } from "./brainstorm/skills";
import { parseMuseTurn } from "./brainstorm/schema";
import { skillOutputSchema } from "./brainstorm/skillOutput";
import type {
  BrainstormState,
  MuseMessage,
  MuseModel,
  MuseSkillId,
  MuseTurnResponse,
} from "./brainstorm/types";
import { summarizeResearchData, type ResearchData } from "./research/data";
import { QWEN_CHAT_COMPLETIONS_URL, QWEN_VISION_MODEL } from "./qwenVision";
import type { AttachmentImagePayload } from "./attachments/images";

const DEEPSEEK_API_URL = "https://api.deepseek.com/chat/completions";
const MAX_HISTORY_MESSAGES = 40;
const ATTEMPT_TIMEOUT_MS = 40_000;

type DeepSeekMessage = {
  content?: unknown;
  reasoning_content?: string | null;
  refusal?: string | null;
};

type DeepSeekResponse = {
  choices?: Array<{
    finish_reason?: string | null;
    message?: DeepSeekMessage;
  }>;
};

function getModelContent(message?: DeepSeekMessage) {
  if (!message) return [];
  const content = extractText(message.content);
  return [content, message.reasoning_content?.trim() ?? "", message.refusal?.trim() ?? ""].filter(Boolean);
}

function extractText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (!Array.isArray(value)) return "";
  return value
    .map((part) => {
      if (typeof part === "string") return part;
      if (typeof part === "object" && part !== null && "text" in part) {
        const text = (part as { text?: unknown }).text;
        return typeof text === "string" ? text : "";
      }
      return "";
    })
    .join("\n")
    .trim();
}

function createTextFallback(content: string): MuseTurnResponse {
  let message = content;
  let question: string | null = null;

  try {
    const parsed = parseModelJson(content);
    if (typeof parsed === "object" && parsed !== null && "message" in parsed && typeof parsed.message === "string") {
      message = parsed.message;
      question = "question" in parsed && typeof parsed.question === "string" ? parsed.question : null;
    }
  } catch {
    // Plain provider prose is already a usable answer.
  }

  return {
    message: message.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim(),
    question,
    statePatch: {},
    confirmation: { required: false, subject: null },
    briefReady: false,
    briefMarkdown: null,
    skillOutput: null,
  };
}

function looksLikeInternalReasoning(content: string) {
  return /(?:我们需要输出\s*JSON|需要遵守|输出格式|statePatch|skillOutput|briefReady|当前\S*(?:模式|阶段|提示)|确保\s*JSON\s*有效)/.test(content);
}

function hasAttemptedSkillOutput(input: unknown) {
  return typeof input === "object"
    && input !== null
    && "skillOutput" in input
    && input.skillOutput !== null;
}

function validateAttemptedSkillOutput(input: unknown, skill: MuseSkillId) {
  if (skill === "brainstorm" || !hasAttemptedSkillOutput(input)) return;
  const rawOutput = (input as { skillOutput: unknown }).skillOutput;
  const parsed = skillOutputSchema.safeParse(rawOutput);
  if (!parsed.success) throw parsed.error;
  if (parsed.data.kind !== skill) {
    throw new SyntaxError(`结构化结果类型 ${parsed.data.kind} 与当前能力 ${skill} 不匹配`);
  }
}

function requiresSkillOutput(skill: MuseSkillId, messages: MuseMessage[]) {
  if (skill !== "interview-analysis") return false;
  const userMessages = messages.filter((message) => message.role === "user");
  const corpus = userMessages.map((message) => message.content).join("\n");
  const latest = userMessages.at(-1)?.content ?? "";
  const hasQuotedEvidence = /(?:P\d+|受访者|用户)\s*[:：]\s*[‘“'\"]/.test(corpus)
    || /[‘“][^’”]+[’”]/.test(corpus);
  const explicitlyRequestsAnalysis = /(?:分析|提炼|编码|主题|洞察|结构化|成果|输出|生成)/.test(latest);
  return hasQuotedEvidence && explicitlyRequestsAnalysis;
}

function getMaxTokens(skill: MuseSkillId, attempt: number) {
  if (skill !== "brainstorm") return attempt === 0 ? 6144 : 4096;
  return attempt === 0 ? 3072 : 2048;
}

function extractJsonObject(content: string): string | null {
  let start = -1;
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let index = 0; index < content.length; index += 1) {
    const character = content[index];

    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (character === "\\") {
        escaped = true;
      } else if (character === '"') {
        inString = false;
      }
      continue;
    }

    if (character === '"') {
      inString = true;
    } else if (character === "{") {
      if (depth === 0) start = index;
      depth += 1;
    } else if (character === "}" && depth > 0) {
      depth -= 1;
      if (depth === 0 && start >= 0) return content.slice(start, index + 1);
    }
  }

  return null;
}

export function parseModelJson(content: string): unknown {
  const candidates = [content.trim()];
  const fenced = content.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1]?.trim();
  if (fenced) candidates.push(fenced);
  const object = extractJsonObject(content);
  if (object) candidates.push(object);

  for (const candidate of candidates) {
    try {
      return JSON.parse(candidate) as unknown;
    } catch {
      // Try the next representation. The model occasionally adds prose or a code fence.
    }
  }

  throw new SyntaxError("模型响应中没有可解析的 JSON 对象");
}

export class ModelProviderError extends Error {
  constructor(
    message: string,
    readonly code: "UPSTREAM_ERROR" | "INVALID_RESPONSE",
    readonly status = 502
  ) {
    super(message);
    this.name = "ModelProviderError";
  }
}

export async function getDeepSeekTurn({
  messages,
  state,
  skill,
  model,
  apiKey,
  signal,
  researchData,
}: {
  messages: MuseMessage[];
  state: BrainstormState;
  skill: MuseSkillId;
  model: MuseModel;
  apiKey: string;
  signal?: AbortSignal;
  researchData?: ResearchData | null;
}): Promise<MuseTurnResponse> {
  return getModelTurn({ messages, state, skill, model, apiKey, signal, researchData, provider: "deepseek" });
}

export async function getQwenTurn({
  messages,
  state,
  skill,
  model,
  apiKey,
  signal,
  researchData,
  attachmentImages = [],
}: {
  messages: MuseMessage[];
  state: BrainstormState;
  skill: MuseSkillId;
  model: "qwen3.6-flash";
  apiKey: string;
  signal?: AbortSignal;
  researchData?: ResearchData | null;
  attachmentImages?: AttachmentImagePayload[];
}): Promise<MuseTurnResponse> {
  return getModelTurn({ messages, state, skill, model, apiKey, signal, researchData, provider: "qwen", attachmentImages });
}

async function getModelTurn({
  messages,
  state,
  skill,
  model,
  apiKey,
  signal,
  researchData,
  provider,
  attachmentImages = [],
}: {
  messages: MuseMessage[];
  state: BrainstormState;
  skill: MuseSkillId;
  model: MuseModel;
  apiKey: string;
  signal?: AbortSignal;
  researchData?: ResearchData | null;
  provider: "deepseek" | "qwen";
  attachmentImages?: AttachmentImagePayload[];
}): Promise<MuseTurnResponse> {
  const imageByAttachmentId = new Map(attachmentImages.map((image) => [image.attachmentId, image.dataUrl]));
  const history = messages.slice(-MAX_HISTORY_MESSAGES).map(({ role, content, attachments }) => {
    const imageUrls = role === "user"
      ? (attachments ?? []).map((attachment) => imageByAttachmentId.get(attachment.id)).filter((url): url is string => Boolean(url))
      : [];
    return {
      role,
      content: provider === "qwen" && imageUrls.length > 0
        ? [{ type: "text", text: content }, ...imageUrls.map((url) => ({ type: "image_url", image_url: { url } }))]
        : content,
    };
  });

  const baseMessages = [
    { role: "system" as const, content: MUSE_BRAINSTORM_SYSTEM_PROMPT },
    { role: "system" as const, content: buildMuseSkillContext(skill) },
    { role: "system" as const, content: buildBrainstormContext(state) },
    ...(researchData ? [{ role: "system" as const, content: summarizeResearchData(researchData) }] : []),
    ...history,
  ];
  const mustReturnSkillOutput = requiresSkillOutput(skill, messages);

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const repairInstruction = attempt === 1
      ? [{ role: "system" as const, content: `上一轮没有生成可用结果。现在只返回一个完整、合法的 JSON 对象，严格遵守既定字段；不要输出推演、规则说明、草稿或 Markdown。skillOutput 必须位于最外层${mustReturnSkillOutput ? "且不得为 null，用户已经提供了足够证据并明确要求结构化成果" : ""}；如果当前能力是机会树，使用最小结构：skillOutput.kind 为 "opportunity-tree"，opportunities 最多 2 项，每项 solutions 最多 1 项；confidence 和 priority 只能使用 "高"、"中"、"低"。` }]
      : [];
    const attemptController = new AbortController();
    let attemptTimedOut = false;
    const timeout = setTimeout(() => {
      attemptTimedOut = true;
      attemptController.abort();
    }, ATTEMPT_TIMEOUT_MS);
    const cancelAttempt = () => attemptController.abort();
    signal?.addEventListener("abort", cancelAttempt, { once: true });

    let res: Response;
    try {
      res = await fetch(provider === "qwen" ? QWEN_CHAT_COMPLETIONS_URL : DEEPSEEK_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(provider === "qwen" ? {
          model: QWEN_VISION_MODEL,
          messages: [...baseMessages, ...repairInstruction],
          stream: false,
          enable_thinking: false,
          response_format: { type: "json_object" },
          max_completion_tokens: getMaxTokens(skill, attempt),
        } : {
          model,
          messages: [...baseMessages, ...repairInstruction],
          stream: false,
          thinking: skill !== "brainstorm" ? { type: "disabled" } : undefined,
          response_format: { type: "json_object" },
          max_tokens: getMaxTokens(skill, attempt),
        }),
        signal: attemptController.signal,
      });
    } catch (error) {
      if (attemptTimedOut && !signal?.aborted && attempt === 1) {
        throw new ModelProviderError("模型生成超时，已停止本轮重试，请缩小问题范围后再试", "INVALID_RESPONSE", 504);
      }
      if (attemptTimedOut && !signal?.aborted) continue;
      throw error;
    } finally {
      clearTimeout(timeout);
      signal?.removeEventListener("abort", cancelAttempt);
    }

    if (!res.ok) {
      throw new ModelProviderError(
        `${provider === "qwen" ? "千问" : "DeepSeek"} 暂时无法完成请求（HTTP ${res.status}）`,
        "UPSTREAM_ERROR",
        502
      );
    }

    const data = (await res.json()) as DeepSeekResponse;
    const choice = data.choices?.[0];
    const contents = getModelContent(choice?.message);
    for (const [contentIndex, content] of contents.entries()) {
      try {
        const parsedJson = parseModelJson(content);
        validateAttemptedSkillOutput(parsedJson, skill);
        const turn = parseMuseTurn(parsedJson, skill);
        if (mustReturnSkillOutput && !turn.skillOutput) {
          throw new SyntaxError("已有可引用证据且用户明确要求分析，但模型未生成结构化结果");
        }
        return turn;
      } catch (error) {
        if (process.env.NODE_ENV === "development") {
          console.warn("[Muse] Model response validation failed", {
            skill,
            attempt: attempt + 1,
            contentIndex,
            contentLength: content.length,
            finishReason: choice?.finish_reason ?? null,
            error: error instanceof Error ? error.message : String(error),
          });
        }
        // Try the final field or one repair request before exposing any text.
      }
    }

    if (choice?.finish_reason === "length") {
      if (attempt === 1) {
        throw new ModelProviderError(
          "模型输出被截断，已自动精简并重试一次，请稍后再试",
          "INVALID_RESPONSE"
        );
      }
      continue;
    }

    if (attempt === 1) {
      const fallback = contents.find((content) => !looksLikeInternalReasoning(content));
      if (fallback) return createTextFallback(fallback);
    }
  }

  throw new ModelProviderError("模型没有生成可用的结构化结果，已自动重试一次", "INVALID_RESPONSE");
}
