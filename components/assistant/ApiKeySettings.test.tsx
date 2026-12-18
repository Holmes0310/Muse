import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ApiKeySettings } from "./ApiKeySettings";

describe("ApiKeySettings", () => {
  it("describes the Qwen key as serving chat and image analysis", () => {
    render(<ApiKeySettings />);

    fireEvent.click(screen.getByRole("button", { name: "API Key 设置" }));

    expect(screen.getByText("千问 API Key（对话与图片分析）")).toBeInTheDocument();
  });
});
