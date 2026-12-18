import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ChatInput } from "./ChatInput";

describe("ChatInput", () => {
  it("shows attachment, skill, voice, and send controls without a model picker", () => {
    render(<ChatInput busy={false} skill="brainstorm" onSkillChange={vi.fn()} onSubmit={vi.fn()} onStop={vi.fn()} />);
    expect(screen.getByRole("button", { name: "添加附件" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "工作模式" })).toHaveValue("brainstorm");
    expect(screen.getByRole("button", { name: "语音输入" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "发送" })).toBeInTheDocument();
    expect(screen.queryByLabelText("选择模型")).not.toBeInTheDocument();
  });

  it("offers Muse's six enabled work modes without placeholder reviews", () => {
    render(<ChatInput busy={false} skill="brainstorm" onSkillChange={vi.fn()} onSubmit={vi.fn()} onStop={vi.fn()} />);
    fireEvent.click(screen.getByRole("combobox", { name: "工作模式" }));

    expect(screen.getByRole("option", { name: /Brainstorm/ })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /研究计划/ })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /访谈与反馈/ })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /用户旅程/ })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /机会树/ })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /产品定义/ })).toBeInTheDocument();
    expect(screen.queryByText("尼尔森评审")).not.toBeInTheDocument();
    expect(screen.queryByText("京东 21 条")).not.toBeInTheDocument();
  });

  it("removes an attachment from the tray before submit", async () => {
    render(<ChatInput busy={false} skill="brainstorm" onSkillChange={vi.fn()} onSubmit={vi.fn()} onStop={vi.fn()} />);
    const input = screen.getByLabelText("选择附件");
    fireEvent.change(input, { target: { files: [new File(["idea"], "idea.txt", { type: "text/plain" })] } });
    expect(await screen.findByText("idea.txt")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "移除 idea.txt" }));
    expect(screen.queryByText("idea.txt")).not.toBeInTheDocument();
  });
});
