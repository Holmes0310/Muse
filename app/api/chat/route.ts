import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDeepSeekTurn, getQwenTurn, ModelProviderError } from "@/lib/deepseek";
import { API_KEY_HEADERS } from "@/lib/apiKeys";
import { isMuseModel } from "@/lib/modelProvider";
import { museSessionSchema } from "@/lib/brainstorm/schema";
import type { MuseModel, MuseSkillId } from "@/lib/brainstorm/types";
import { researchDataSchema } from "@/lib/research/data";
import { analyzeChatImages, QwenVisionError } from "@/lib/qwenVision";

const REQUEST_TIMEOUT_MS = 90_000;
const MAX_MESSAGE_LENGTH = 20_000;

const requestSchema = z.object({
  model: z.custom<MuseModel>(isMuseModel, "不支持的模型"),
  skill: z.custom<MuseSkillId>(
    (value): value is MuseSkillId => [
      "brainstorm",
      "research-plan",
      "interview-analysis",
      "journey-map",
      "opportunity-tree",
      "prd",
    ].includes(value as MuseSkillId),
    "不支持的工作模式"
  ),
  messages: z
    .array(
      z.object({
        id: z.string().min(1).max(200),
        role: z.enum(["user", "assistant"]),
        content: z.string().min(1).max(MAX_MESSAGE_LENGTH),
        createdAt: z.string().min(1).max(100),
        attachments: z.array(z.object({
          id: z.string().min(1).max(200),
          name: z.string().min(1).max(500),
          mimeType: z.string().min(1).max(100),
          size: z.number().nonnegative(),
          kind: z.enum(["image", "document"]),
          extractedText: z.string().nullable(),
          createdAt: z.string().min(1).max(100),
        })).default([]),
      })
    )
    .min(1)
    .max(100),
  brainstorm: z.unknown(),
  researchData: researchDataSchema.nullable().optional(),
  attachmentImages: z.array(z.object({
    attachmentId: z.string().min(1).max(200),
    dataUrl: z.string().regex(/^data:image\/(png|jpeg|webp|gif);base64,/).max(30_000_000),
  })).max(8).default([]),
});

function errorResponse(error: string, code: string, status: number) {
  return NextResponse.json({ error, code }, { status });
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("请求内容不是有效的 JSON", "INVALID_REQUEST", 400);
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(
      parsed.error.issues[0]?.message ?? "请求参数无效",
      "INVALID_REQUEST",
      400
    );
  }

  const isQwen = parsed.data.model === "qwen3.6-flash";
  const deepseekApiKey = request.headers.get(API_KEY_HEADERS.deepseek);
  const qwenApiKey = request.headers.get(API_KEY_HEADERS.qwen);
  if (isQwen && !qwenApiKey) return errorResponse("请先在左下角设置中填写千问 API Key", "MISSING_API_KEY", 400);
  if (!isQwen && !deepseekApiKey) return errorResponse("请先在左下角设置中填写 DeepSeek API Key", "MISSING_API_KEY", 400);
  if (!isQwen && parsed.data.attachmentImages.length > 0 && !qwenApiKey) {
    return errorResponse("DeepSeek 识图需要千问协助，请先在左下角设置中填写千问 API Key", "MISSING_API_KEY", 400);
  }

  const sessionResult = museSessionSchema.safeParse({
    version: 1,
    id: "request-validation",
    model: parsed.data.model,
    skill: parsed.data.skill,
    messages: parsed.data.messages,
    brainstorm: parsed.data.brainstorm,
    briefMarkdown: null,
    skillOutput: null,
    researchData: parsed.data.researchData ?? null,
    inspirationReferences: [],
    createdAt: parsed.data.messages[0].createdAt,
    updatedAt: new Date().toISOString(),
  });
  if (!sessionResult.success) {
    return errorResponse("Brainstorm 会话状态无效", "INVALID_REQUEST", 400);
  }

  const controller = new AbortController();
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);
  const cancelOnDisconnect = () => controller.abort();
  request.signal.addEventListener("abort", cancelOnDisconnect, { once: true });

  try {
    let messages = sessionResult.data.messages;
    if (!isQwen && parsed.data.attachmentImages.length > 0 && qwenApiKey) {
      const evidence = await analyzeChatImages({ images: parsed.data.attachmentImages, apiKey: qwenApiKey, signal: controller.signal });
      const evidenceById = new Map(evidence.map((item) => [item.attachmentId, item.description]));
      messages = messages.map((message) => {
        const visualEvidence = (message.attachments ?? [])
          .map((attachment) => {
            const description = evidenceById.get(attachment.id);
            return description ? `- ${attachment.name}：${description}` : null;
          })
          .filter((item): item is string => item !== null);
        return visualEvidence.length > 0
          ? { ...message, content: `${message.content}\n\n图片视觉证据（由千问识别，仅代表图片中可见内容）：\n${visualEvidence.join("\n")}` }
          : message;
      });
    }

    const common = {
      messages,
      state: sessionResult.data.brainstorm,
      skill: sessionResult.data.skill,
      researchData: sessionResult.data.researchData,
      signal: controller.signal,
    };
    const turn = isQwen
      ? await getQwenTurn({ ...common, model: "qwen3.6-flash", apiKey: qwenApiKey!, attachmentImages: parsed.data.attachmentImages })
      : await getDeepSeekTurn({ ...common, model: sessionResult.data.model, apiKey: deepseekApiKey! });
    return NextResponse.json(turn);
  } catch (err) {
    if (controller.signal.aborted) {
      return errorResponse(
        timedOut ? "模型响应超时，请重试" : "请求已取消",
        timedOut ? "MODEL_TIMEOUT" : "REQUEST_CANCELLED",
        timedOut ? 504 : 499
      );
    }
    if (err instanceof ModelProviderError) {
      return errorResponse(err.message, err.code, err.status);
    }
    if (err instanceof QwenVisionError) {
      return errorResponse(err.message, "UPSTREAM_ERROR", err.status);
    }
    if (process.env.NODE_ENV === "development") {
      console.error("[Muse] Unhandled chat error", err);
    }
    return errorResponse("服务暂时不可用，请稍后重试", "INTERNAL_ERROR", 500);
  } finally {
    clearTimeout(timeout);
    request.signal.removeEventListener("abort", cancelOnDisconnect);
  }
}
