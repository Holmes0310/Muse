import { describe, expect, it } from "vitest";
import { getSkillLabel, getWorkspaceActionLabel } from "./sessionPresentation";

describe("session presentation", () => {
  it("uses a workspace-specific primary action", () => {
    expect(getWorkspaceActionLabel("conversation")).toBe("新对话");
    expect(getWorkspaceActionLabel("library")).toBe("导入图片文件夹");
  });

  it("presents durable skill labels in Chinese", () => {
    expect(getSkillLabel("brainstorm")).toBe("Brainstorm");
    expect(getSkillLabel("research-plan")).toBe("研究计划");
    expect(getSkillLabel("interview-analysis")).toBe("访谈与反馈");
    expect(getSkillLabel("journey-map")).toBe("用户旅程");
    expect(getSkillLabel("opportunity-tree")).toBe("机会树");
    expect(getSkillLabel("prd")).toBe("产品定义");
  });
});
