import { beforeEach, describe, expect, it } from "vitest";
import { loadMuseSessionStore, MUSE_SESSION_STORE_KEY } from "./storage";

describe("session store migration", () => {
  beforeEach(() => window.localStorage.clear());

  it("preserves a legacy v2 conversation while adding new session defaults", () => {
    window.localStorage.setItem(MUSE_SESSION_STORE_KEY, JSON.stringify({
      version: 2,
      activeSessionId: "legacy",
      sessionOrder: ["legacy"],
      titles: {},
      sessions: {
        legacy: {
          version: 1,
          id: "legacy",
          model: "deepseek-v4-pro",
          messages: [{
            id: "question",
            role: "user",
            content: "保留这段对话",
            createdAt: "2026-08-31T12:00:00.000Z",
          }],
          brainstorm: {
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
          },
          briefMarkdown: null,
          inspirationReferences: [],
          createdAt: "2026-08-31T12:00:00.000Z",
          updatedAt: "2026-08-31T12:00:00.000Z",
        },
      },
    }));

    const store = loadMuseSessionStore();

    expect(store.activeSessionId).toBe("legacy");
    expect(store.sessions.legacy.messages[0].content).toBe("保留这段对话");
    expect(store.sessions.legacy.skill).toBe("brainstorm");
    expect(store.sessions.legacy.acceptedAnswerIds).toEqual([]);
  });
});
