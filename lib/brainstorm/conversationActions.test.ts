import { describe, expect, it } from "vitest";
import {
  createSessionForSkill,
  setAnswerAccepted,
} from "./conversationActions";
import { createEmptyMuseSession } from "./types";

describe("conversation actions", () => {
  it("adds and removes an assistant answer from the accepted plan", () => {
    const session = createEmptyMuseSession();

    const accepted = setAnswerAccepted(session, "answer-1", true);
    expect(accepted.acceptedAnswerIds).toEqual(["answer-1"]);

    const removed = setAnswerAccepted(accepted, "answer-1", false);
    expect(removed.acceptedAnswerIds).toEqual([]);
  });

  it("creates a clean session when switching skill and preserves the source", () => {
    const source = {
      ...createEmptyMuseSession(),
      messages: [{
        id: "message-1",
        role: "user" as const,
        content: "评审这个界面",
        createdAt: "2026-09-01T00:00:00.000Z",
      }],
    };

    const next = createSessionForSkill(source, "journey-map");

    expect(next.id).not.toBe(source.id);
    expect(next.skill).toBe("journey-map");
    expect(next.messages).toEqual([]);
    expect(source.skill).toBe("brainstorm");
    expect(source.messages).toHaveLength(1);
  });
});
