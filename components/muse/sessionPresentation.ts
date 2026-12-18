import type { MuseSession, MuseSessionSummary, MuseSkillId } from "@/lib/brainstorm/types";
import { getMuseSkill } from "@/lib/brainstorm/skills";

export function getWorkspaceActionLabel(workspace: "conversation" | "library"): "新对话" | "导入图片文件夹" {
  return workspace === "conversation" ? "新对话" : "导入图片文件夹";
}

export function getSkillLabel(skill: MuseSkillId): string {
  return getMuseSkill(skill).label;
}

export type SessionGroup = {
  label: "今天" | "昨天" | "更早";
  sessions: MuseSessionSummary[];
};

export function deriveSessionTitle(session: MuseSession, customTitle?: string): string {
  const custom = customTitle?.trim();
  if (custom) return custom;

  const firstUserMessage = session.messages.find((message) => message.role === "user");
  if (!firstUserMessage) return "新对话";

  const normalized = firstUserMessage.content.replace(/\s+/g, " ").trim();
  if (!normalized) return "新对话";
  return Array.from(normalized).slice(0, 36).join("");
}

function startOfLocalDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export function groupSessionSummaries(
  summaries: MuseSessionSummary[],
  now = new Date()
): SessionGroup[] {
  const today = startOfLocalDay(now);
  const yesterday = today - 24 * 60 * 60 * 1000;
  const buckets: Record<SessionGroup["label"], MuseSessionSummary[]> = {
    今天: [],
    昨天: [],
    更早: [],
  };

  [...summaries]
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    .forEach((session) => {
      const timestamp = Date.parse(session.updatedAt);
      const label = timestamp >= today ? "今天" : timestamp >= yesterday ? "昨天" : "更早";
      buckets[label].push(session);
    });

  return (["今天", "昨天", "更早"] as const)
    .filter((label) => buckets[label].length > 0)
    .map((label) => ({ label, sessions: buckets[label] }));
}
