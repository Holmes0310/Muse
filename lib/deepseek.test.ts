import { afterEach, describe, expect, it, vi } from "vitest";
import { createInitialBrainstormState } from "./brainstorm/types";
import { getDeepSeekTurn, getQwenTurn, parseModelJson } from "./deepseek";

const response = { message: "已完成整理。", question: null };

describe("parseModelJson", () => {
  it("parses a plain JSON response", () => {
    expect(parseModelJson(JSON.stringify(response))).toEqual(response);
  });

  it("parses JSON inside a markdown code fence", () => {
    expect(parseModelJson(`\n\`\`\`json\n${JSON.stringify(response)}\n\`\`\`\n`)).toEqual(response);
  });

  it("extracts JSON surrounded by explanatory text", () => {
    expect(parseModelJson(`下面是结果：\n${JSON.stringify(response)}\n以上。`)).toEqual(response);
  });

  it("rejects content without a JSON object", () => {
    expect(() => parseModelJson("模型暂时无法回答")).toThrow("JSON");
  });
});

describe("getDeepSeekTurn", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("reserves final-answer budget and disables extra reasoning for opportunity trees", async () => {
    const validTurn = {
      message: "已整理出优先机会。",
      question: null,
      statePatch: {},
      confirmation: { required: false, subject: null },
      briefReady: false,
      briefMarkdown: null,
      skillOutput: {
        kind: "opportunity-tree",
        title: "机会树",
        outcome: "缩短就医决策时间",
        opportunities: [{
          id: "O1",
          title: "判断紧急程度",
          userNeed: "快速判断是否要去急诊",
          evidenceIds: ["E1"],
          confidence: "高",
          solutions: [{ id: "S1", title: "分诊问答", hypothesis: "结构化问答能减少犹豫", priority: "高", experiment: "测试原型", metric: "完成时间" }],
        }],
        assumptions: [],
        nextStep: "验证分诊问答",
      },
    };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify(validTurn) } }] }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await getDeepSeekTurn({
      messages: [{ id: "user-1", role: "user", content: "生成机会树", createdAt: new Date().toISOString() }],
      state: createInitialBrainstormState("opportunity-tree"),
      skill: "opportunity-tree",
      model: "deepseek-v4-pro",
      apiKey: "test-key",
    });

    const request = fetchMock.mock.calls[0][1] as RequestInit;
    const body = JSON.parse(String(request.body)) as { max_tokens: number; thinking?: { type: string } };
    expect(body.max_tokens).toBeGreaterThanOrEqual(4096);
    expect(body.thinking).toEqual({ type: "disabled" });
  });

  it.each(["research-plan", "interview-analysis", "journey-map", "prd"] as const)(
    "reserves final-answer budget and disables extra reasoning for %s",
    async (skill) => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [{
            finish_reason: "stop",
            message: {
              content: JSON.stringify({
                message: "已生成结构化结果。",
                question: null,
                statePatch: {},
                confirmation: { required: false, subject: null },
                briefReady: false,
                briefMarkdown: null,
                skillOutput: null,
              }),
            },
          }],
        }),
      });
      vi.stubGlobal("fetch", fetchMock);

      await getDeepSeekTurn({
        messages: [{ id: "user-1", role: "user", content: "生成结构化结果", createdAt: new Date().toISOString() }],
        state: createInitialBrainstormState(skill),
        skill,
        model: "deepseek-v4-pro",
        apiKey: "test-key",
      });

      const request = fetchMock.mock.calls[0][1] as RequestInit;
      const body = JSON.parse(String(request.body)) as { max_tokens: number; thinking?: { type: string } };
      expect(body.max_tokens).toBeGreaterThanOrEqual(4096);
      expect(body.thinking).toEqual({ type: "disabled" });
    }
  );

  it("repairs an attempted structured result instead of silently dropping it", async () => {
    const envelope = {
      message: "已完成访谈分析。",
      question: null,
      statePatch: {},
      confirmation: { required: false, subject: null },
      briefReady: false,
      briefMarkdown: null,
    };
    const validOutput = {
      kind: "interview-analysis",
      title: "访谈分析",
      evidence: [{ id: "E1", quote: "找图太慢", source: "P1", code: "检索低效", confidence: "高" }],
      themes: [{ name: "检索困难", summary: "用户难以找回旧图", evidenceIds: ["E1"], frequency: "1/1", tension: null }],
      insights: [{ statement: "用户需要更低成本的检索方式", evidenceIds: ["E1"], implication: "优先验证语义搜索" }],
      limitations: ["样本量小"],
      nextStep: "补充访谈",
    };
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify({ ...envelope, skillOutput: { kind: "interview-analysis", title: "访谈分析" } }) } }] }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify({ ...envelope, skillOutput: validOutput }) } }] }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const result = await getDeepSeekTurn({
      messages: [{ id: "user-1", role: "user", content: "分析访谈", createdAt: new Date().toISOString() }],
      state: createInitialBrainstormState("interview-analysis"),
      skill: "interview-analysis",
      model: "deepseek-v4-flash",
      apiKey: "test-key",
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.skillOutput?.kind).toBe("interview-analysis");
  });

  it("repairs a missing interview result when quoted evidence was supplied", async () => {
    const envelope = {
      message: "已完成访谈分析。",
      question: null,
      statePatch: {},
      confirmation: { required: false, subject: null },
      briefReady: false,
      briefMarkdown: null,
    };
    const validOutput = {
      kind: "interview-analysis",
      title: "访谈分析",
      evidence: [{ id: "E1", quote: "找图太慢", source: "P1", code: "检索低效", confidence: "高" }],
      themes: [{ name: "检索困难", summary: "用户难以找回旧图", evidenceIds: ["E1"], frequency: "1/1", tension: null }],
      insights: [{ statement: "用户需要更低成本的检索方式", evidenceIds: ["E1"], implication: "验证语义搜索" }],
      limitations: ["样本量小"],
      nextStep: "补充访谈",
    };
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify({ ...envelope, skillOutput: null }) } }] }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify({ ...envelope, skillOutput: validOutput }) } }] }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const result = await getDeepSeekTurn({
      messages: [{ id: "user-1", role: "user", content: "P1：‘找图太慢。’ 请分析并输出结构化成果。", createdAt: new Date().toISOString() }],
      state: createInitialBrainstormState("interview-analysis"),
      skill: "interview-analysis",
      model: "deepseek-v4-flash",
      apiKey: "test-key",
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.skillOutput?.kind).toBe("interview-analysis");
  });

  it("reports repeated output truncation instead of exposing incomplete reasoning", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{
          finish_reason: "length",
          message: { content: null, reasoning_content: "先分析用户机会和对应证据。" },
        }],
      }),
    }));

    await expect(getDeepSeekTurn({
      messages: [{ id: "user-1", role: "user", content: "生成机会树", createdAt: new Date().toISOString() }],
      state: createInitialBrainstormState("opportunity-tree"),
      skill: "opportunity-tree",
      model: "deepseek-v4-pro",
      apiKey: "test-key",
    })).rejects.toThrow("输出被截断");
  });

  it("uses reasoning_content when the provider leaves content empty", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{
          message: {
            content: null,
            reasoning_content: `已完成分析。\n${JSON.stringify({
              message: "已完成分析。",
              question: null,
              statePatch: {},
              confirmation: { required: false, subject: null },
              briefReady: false,
              briefMarkdown: null,
            })}`,
          },
        }],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await getDeepSeekTurn({
      messages: [{ id: "user-1", role: "user", content: "梳理用户旅程", createdAt: new Date().toISOString() }],
      state: createInitialBrainstormState("journey-map"),
      skill: "journey-map",
      model: "deepseek-v4-pro",
      apiKey: "test-key",
    });

    expect(result.message).toBe("已完成分析。");
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("keeps provider prose as a usable answer when JSON validation fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ choices: [{ message: { content: "我需要先确认目标用户。" } }] }),
    }));

    const result = await getDeepSeekTurn({
      messages: [{ id: "user-1", role: "user", content: "梳理用户旅程", createdAt: new Date().toISOString() }],
      state: createInitialBrainstormState("journey-map"),
      skill: "journey-map",
      model: "deepseek-v4-pro",
      apiKey: "test-key",
    });

    expect(result.message).toBe("我需要先确认目标用户。");
    expect(result.skillOutput).toBeNull();
  });

  it("extracts text from mixed provider content parts", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ choices: [{ message: { content: [{ type: "text", text: "先确认使用场景。" }] } }] }),
    }));

    const result = await getDeepSeekTurn({
      messages: [{ id: "user-1", role: "user", content: "梳理用户旅程", createdAt: new Date().toISOString() }],
      state: createInitialBrainstormState("journey-map"),
      skill: "journey-map",
      model: "deepseek-v4-pro",
      apiKey: "test-key",
    });

    expect(result.message).toBe("先确认使用场景。");
  });

  it("retries instead of exposing provider reasoning as a user answer", async () => {
    const validTurn = {
      message: "已整理出优先机会。",
      question: null,
      statePatch: {},
      confirmation: { required: false, subject: null },
      briefReady: false,
      briefMarkdown: null,
      skillOutput: {
        kind: "opportunity-tree",
        title: "机会树",
        outcome: "缩短就医决策时间",
        opportunities: [{
          id: "O1",
          title: "判断紧急程度",
          userNeed: "快速判断是否要去急诊",
          evidenceIds: ["E1"],
          confidence: "高",
          solutions: [{ id: "S1", title: "分诊问答", hypothesis: "结构化问答能减少犹豫", priority: "高", experiment: "测试原型", metric: "完成时间" }],
        }],
        assumptions: [],
        nextStep: "验证分诊问答",
      },
    };
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ choices: [{ message: { content: "我们需要输出 JSON，并且需要确保 statePatch 有效。" } }] }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify(validTurn) } }] }) });
    vi.stubGlobal("fetch", fetchMock);

    const result = await getDeepSeekTurn({
      messages: [{ id: "user-1", role: "user", content: "生成机会树", createdAt: new Date().toISOString() }],
      state: createInitialBrainstormState("opportunity-tree"),
      skill: "opportunity-tree",
      model: "deepseek-v4-pro",
      apiKey: "test-key",
    });

    expect(result.message).toBe("已整理出优先机会。");
    expect(result.skillOutput?.kind).toBe("opportunity-tree");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("getQwenTurn", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("uses the same skill envelope and sends attached images to Qwen", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{
          message: {
            content: JSON.stringify({
              message: "已结合界面截图生成用户旅程。",
              question: null,
              statePatch: {},
              confirmation: { required: false, subject: null },
              briefReady: false,
              briefMarkdown: null,
              skillOutput: null,
            }),
          },
        }],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await getQwenTurn({
      messages: [{
        id: "user-1",
        role: "user",
        content: "根据截图梳理用户旅程",
        createdAt: new Date().toISOString(),
        attachments: [{
          id: "image-1",
          name: "checkout.png",
          mimeType: "image/png",
          size: 128,
          kind: "image",
          extractedText: null,
          createdAt: new Date().toISOString(),
        }],
      }],
      state: createInitialBrainstormState("journey-map"),
      skill: "journey-map",
      model: "qwen3.6-flash",
      apiKey: "qwen-key",
      attachmentImages: [{ attachmentId: "image-1", dataUrl: "data:image/png;base64,aW1hZ2U=" }],
    });

    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions",
    );
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    const body = JSON.parse(String(init.body));
    expect(body).toMatchObject({
      model: "qwen3.6-flash",
      enable_thinking: false,
      response_format: { type: "json_object" },
    });
    const userMessage = body.messages.find((message: { role: string; content: unknown }) => message.role === "user");
    expect(userMessage.content).toEqual([
      { type: "text", text: "根据截图梳理用户旅程" },
      { type: "image_url", image_url: { url: "data:image/png;base64,aW1hZ2U=" } },
    ]);
  });
});
