import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ConversationTimeline } from "./ConversationTimeline";
import type { MuseMessage } from "@/lib/brainstorm/types";

const messages: MuseMessage[] = [
  { id: "q", role: "user", content: "短问题", createdAt: "2026-09-01T00:00:00.000Z" },
  { id: "a", role: "assistant", content: "设计建议", createdAt: "2026-09-01T00:01:00.000Z" },
];

describe("ConversationTimeline", () => {
  it("renders a naturally sized right-aligned user message with copy", () => {
    render(<ConversationTimeline messages={messages} thinking={false} acceptedAnswerIds={[]} onAcceptedChange={vi.fn()} />);

    const question = screen.getByText("短问题").closest("article");
    expect(question).toHaveClass("w-fit", "ml-auto");
    expect(screen.getByRole("button", { name: "复制问题" })).toBeInTheDocument();
  });

  it("offers feedback and persistent plan actions for assistant answers", () => {
    const onAcceptedChange = vi.fn();
    render(<ConversationTimeline messages={messages} thinking={false} acceptedAnswerIds={[]} onAcceptedChange={onAcceptedChange} />);

    expect(screen.getByRole("button", { name: "复制回答" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "有帮助" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "没有帮助" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "加入方案" }));
    expect(onAcceptedChange).toHaveBeenCalledWith("a", true);
  });

  it("shows the accepted state for an answer already in the plan", () => {
    render(<ConversationTimeline messages={messages} thinking={false} acceptedAnswerIds={["a"]} onAcceptedChange={vi.fn()} />);
    expect(screen.getByRole("button", { name: "移出方案" })).toHaveTextContent("已加入");
  });

  it("hides leaked model reasoning from a legacy session", () => {
    render(<ConversationTimeline messages={[{
      id: "legacy", role: "assistant", createdAt: "2026-09-01T00:00:00.000Z",
      content: "我们需要输出 JSON，并确保 statePatch 有效。",
    }]} thinking={false} acceptedAnswerIds={[]} onAcceptedChange={vi.fn()} />);

    expect(screen.getByText("这次没有生成可用成果。请重新发送，Muse 会自动校正输出格式。")).toBeInTheDocument();
    expect(screen.queryByText(/我们需要输出 JSON/)).not.toBeInTheDocument();
  });
});
