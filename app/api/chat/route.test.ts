import { afterEach, describe, expect, it, vi } from "vitest";
import { createInitialBrainstormState } from "@/lib/brainstorm/types";
import { POST } from "./route";

const validTurn = {
  message: "已完成分析。",
  question: null,
  statePatch: {},
  confirmation: { required: false, subject: null },
  briefReady: false,
  briefMarkdown: null,
  skillOutput: null,
};

describe("POST /api/chat model routing", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("requires the Qwen key when Qwen is selected", async () => {
    const response = await POST(request({ model: "qwen3.6-flash" }));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: "请先在左下角设置中填写千问 API Key",
      code: "MISSING_API_KEY",
    });
  });

  it("routes a Qwen session and its image to the Qwen endpoint", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ choices: [{ message: { content: JSON.stringify(validTurn) } }] }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const response = await POST(request({ model: "qwen3.6-flash", qwenKey: "qwen-key", withImage: true }));

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls[0][0]).toContain("dashscope.aliyuncs.com");
    const body = JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body));
    expect(body.messages.at(-1).content).toContainEqual({
      type: "image_url",
      image_url: { url: "data:image/png;base64,aW1hZ2U=" },
    });
  });

  it("uses Qwen vision evidence before a DeepSeek skill request", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ choices: [{ message: { content: "结算页包含地址、优惠和付款按钮。" } }] }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ choices: [{ message: { content: JSON.stringify(validTurn) } }] }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const response = await POST(request({
      model: "deepseek-v4-pro",
      deepseekKey: "deepseek-key",
      qwenKey: "qwen-key",
      withImage: true,
    }));

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toContain("dashscope.aliyuncs.com");
    expect(fetchMock.mock.calls[1][0]).toContain("api.deepseek.com");
    const deepSeekBody = JSON.parse(String((fetchMock.mock.calls[1][1] as RequestInit).body));
    expect(deepSeekBody.messages.at(-1).content).toContain("图片视觉证据");
    expect(deepSeekBody.messages.at(-1).content).toContain("结算页包含地址、优惠和付款按钮");
  });
});

function request({
  model,
  deepseekKey,
  qwenKey,
  withImage = false,
}: {
  model: string;
  deepseekKey?: string;
  qwenKey?: string;
  withImage?: boolean;
}) {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (deepseekKey) headers.set("x-deepseek-api-key", deepseekKey);
  if (qwenKey) headers.set("x-qwen-api-key", qwenKey);
  const now = new Date().toISOString();
  return new Request("http://localhost/api/chat", {
    method: "POST",
    headers,
    body: JSON.stringify({
      model,
      skill: "journey-map",
      messages: [{
        id: "user-1",
        role: "user",
        content: "分析这张结算页",
        createdAt: now,
        attachments: withImage ? [{
          id: "image-1",
          name: "checkout.png",
          mimeType: "image/png",
          size: 128,
          kind: "image",
          extractedText: null,
          createdAt: now,
        }] : [],
      }],
      attachmentImages: withImage
        ? [{ attachmentId: "image-1", dataUrl: "data:image/png;base64,aW1hZ2U=" }]
        : [],
      brainstorm: createInitialBrainstormState("journey-map"),
      researchData: null,
    }),
  }) as Parameters<typeof POST>[0];
}
