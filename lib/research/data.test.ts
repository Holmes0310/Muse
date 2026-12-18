import { describe, expect, it } from "vitest";
import { calculateResearchStats, parseResearchFile, summarizeResearchData } from "./data";

describe("research data", () => {
  it("parses survey rows and calculates counts and missing values", () => {
    const data = parseResearchFile("用户,满意度,渠道\nA,满意,站内\nB,,站内\nC,满意,朋友", "survey.csv");
    expect(data.records).toHaveLength(3);
    expect(data.fieldStats.find((stat) => stat.field === "满意度")).toMatchObject({ answered: 2, missing: 1, unique: 1 });
    expect(data.fieldStats.find((stat) => stat.field === "满意度")?.values).toEqual([{ value: "满意", count: 2 }]);
  });

  it("keeps text evidence as separate source records", () => {
    const data = parseResearchFile("用户说第一件事。\n\n用户说第二件事。", "interviews.md");
    expect(data.records.map((record) => record.text)).toEqual(["用户说第一件事。", "用户说第二件事。"]);
    expect(summarizeResearchData(data)).toContain("样本数 2");
  });

  it("recomputes stats when records are merged", () => {
    const data = parseResearchFile("年龄段\n18-24\n25-34", "a.csv");
    expect(calculateResearchStats(data.records)[0].values).toHaveLength(2);
  });
});
