export const QWEN_VISION_MODEL = "qwen3.6-flash";

export const QWEN_CHAT_COMPLETIONS_URL =
  "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions";

export type QwenImageEvidence = {
  attachmentId: string;
  description: string;
};

export class QwenVisionError extends Error {
  constructor(message: string, readonly status = 502) {
    super(message);
    this.name = "QwenVisionError";
  }
}

export async function analyzeChatImages({
  images,
  apiKey,
  signal,
}: {
  images: Array<{ attachmentId: string; dataUrl: string }>;
  apiKey: string;
  signal?: AbortSignal;
}): Promise<QwenImageEvidence[]> {
  return Promise.all(images.map(async (image) => {
    const response = await fetch(QWEN_CHAT_COMPLETIONS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: QWEN_VISION_MODEL,
        enable_thinking: false,
        max_completion_tokens: 700,
        messages: [{
          role: "system",
          content: "你是资深产品设计研究员。客观描述图片中可见的界面、信息层级、交互元素、视觉特征和潜在体验问题。不要猜测图片外的信息。使用简体中文纯文本回答。",
        }, {
          role: "user",
          content: [
            { type: "text", text: "请提取这张图片中可供产品设计分析使用的视觉证据。" },
            { type: "image_url", image_url: { url: image.dataUrl } },
          ],
        }],
      }),
      signal,
    });
    if (!response.ok) {
      throw new QwenVisionError(`千问图片分析暂时无法完成（HTTP ${response.status}）`);
    }
    const payload = await response.json() as { choices?: Array<{ message?: { content?: unknown } }> };
    const content = payload.choices?.[0]?.message?.content;
    const description = typeof content === "string" ? content.trim() : "";
    if (!description) throw new QwenVisionError("千问没有返回可用的图片分析");
    return { attachmentId: image.attachmentId, description };
  }));
}
