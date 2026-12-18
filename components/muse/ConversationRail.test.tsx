import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { createInitialBrainstormState } from "@/lib/brainstorm/types";

vi.mock("@/components/assistant/WaveformHero", () => ({ WaveformHero: () => <div>律动状态</div> }));
vi.mock("@/components/assistant/StatusLabel", () => ({ StatusLabel: () => <div>准备倾听</div> }));

import { ConversationRail } from "./ConversationRail";

describe("ConversationRail", () => {
  it("owns model, waveform status, and progress in one ordered rail", () => {
    render(<ConversationRail
      model="deepseek-v4-pro"
      onModelChange={vi.fn()}
      appState="idle"
      brainstorm={{ ...createInitialBrainstormState(), nextAction: "确认设计目标" }}
      skill="brainstorm"
    />);
    const rail = screen.getByTestId("conversation-rail");
    const content = within(rail);

    expect(content.getByRole("button", { name: "选择模型，当前 DeepSeek V4 Pro" })).toBeInTheDocument();
    expect(content.getByText("律动状态")).toBeInTheDocument();
    expect(content.getByText("Brainstorm · 问题澄清")).toBeInTheDocument();
    expect(content.getByText("确认设计目标")).toBeInTheDocument();
  });
});
