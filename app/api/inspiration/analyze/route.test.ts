import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const imageDataUrl = "data:image/png;base64,aW1hZ2U=";
const analysis = {
  visualSummary: "一张采用大留白和高对比排版的产品界面。",
  designTypes: ["产品界面"],
  styles: ["极简"],
  colors: ["黑色", "白色"],
  composition: ["居中布局"],
  scenarios: ["产品展示"],
  keywords: ["留白", "高对比"],
};

describe("POST /api/inspiration/analyze", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("requires a Qwen API key", async () => {
    const response = await POST(request());

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "图片分析需要千问视觉模型。请在左下角设置中填写千问 API Key。",
    });
  });

  it("uses Qwen vision with non-thinking JSON output", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ choices: [{ message: { content: JSON.stringify(analysis) } }] }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const response = await POST(request("qwen-test-key"));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual(analysis);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions",
    );
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(init.headers).toEqual({
      "Content-Type": "application/json",
      Authorization: "Bearer qwen-test-key",
    });
    const body = JSON.parse(String(init.body));
    expect(body).toMatchObject({
      model: "qwen3.6-flash",
      enable_thinking: false,
      response_format: { type: "json_object" },
    });
    expect(body.messages[1].content[1].image_url.url).toBe(imageDataUrl);
  });
});

function request(apiKey?: string) {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (apiKey) headers.set("x-qwen-api-key", apiKey);
  return new Request("http://localhost/api/inspiration/analyze", {
    method: "POST",
    headers,
    body: JSON.stringify({ imageDataUrl }),
  }) as Parameters<typeof POST>[0];
}
