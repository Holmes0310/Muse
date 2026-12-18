import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ModelPicker } from "./ModelPicker";

describe("ModelPicker", () => {
  it("selects a model from a Muse-styled listbox", () => {
    const onModelChange = vi.fn();
    render(<ModelPicker model="deepseek-v4-pro" onModelChange={onModelChange} />);

    fireEvent.click(screen.getByRole("button", { name: "选择模型，当前 DeepSeek V4 Pro" }));
    expect(screen.getByRole("listbox", { name: "模型" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "DeepSeek V4 Pro" })).toHaveAttribute("aria-selected", "true");
    fireEvent.click(screen.getByRole("option", { name: "DeepSeek V4 Flash" }));
    expect(onModelChange).toHaveBeenCalledWith("deepseek-v4-flash");
    expect(screen.queryByRole("listbox", { name: "模型" })).not.toBeInTheDocument();
  });

  it("offers Qwen vision as a complete Muse model", () => {
    const onModelChange = vi.fn();
    render(<ModelPicker model="deepseek-v4-pro" onModelChange={onModelChange} />);

    fireEvent.click(screen.getByRole("button", { name: "选择模型，当前 DeepSeek V4 Pro" }));
    fireEvent.click(screen.getByRole("option", { name: "千问 Qwen3.6 Flash" }));

    expect(onModelChange).toHaveBeenCalledWith("qwen3.6-flash");
  });

  it("supports keyboard selection and Escape", () => {
    const onModelChange = vi.fn();
    render(<ModelPicker model="deepseek-v4-pro" onModelChange={onModelChange} />);
    const trigger = screen.getByRole("button", { name: "选择模型，当前 DeepSeek V4 Pro" });

    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    expect(screen.getByRole("listbox", { name: "模型" })).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole("listbox", { name: "模型" }), { key: "ArrowDown" });
    fireEvent.keyDown(screen.getByRole("listbox", { name: "模型" }), { key: "Enter" });
    expect(onModelChange).toHaveBeenCalledWith("deepseek-v4-flash");

    fireEvent.click(trigger);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("listbox", { name: "模型" })).not.toBeInTheDocument();
  });

  it("closes when clicking outside", () => {
    render(<div><ModelPicker model="deepseek-v4-pro" onModelChange={vi.fn()} /><button>外部</button></div>);
    fireEvent.click(screen.getByRole("button", { name: "选择模型，当前 DeepSeek V4 Pro" }));
    fireEvent.mouseDown(screen.getByRole("button", { name: "外部" }));
    expect(screen.queryByRole("listbox", { name: "模型" })).not.toBeInTheDocument();
  });
});
