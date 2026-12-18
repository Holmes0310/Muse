import { z } from "zod";

export const researchRecordSchema = z.object({
  id: z.string().min(1),
  source: z.string().min(1),
  text: z.string(),
  fields: z.record(z.string(), z.string()).default({}),
  createdAt: z.string().min(1),
});

export const researchFieldStatSchema = z.object({
  field: z.string().min(1),
  answered: z.number().int().nonnegative(),
  missing: z.number().int().nonnegative(),
  unique: z.number().int().nonnegative(),
  values: z.array(z.object({ value: z.string(), count: z.number().int().nonnegative() })).default([]),
});

export const researchDataSchema = z.object({
  version: z.literal(1),
  importedAt: z.string().min(1),
  records: z.array(researchRecordSchema).max(500),
  fieldStats: z.array(researchFieldStatSchema).max(100),
});

export type ResearchRecord = z.infer<typeof researchRecordSchema>;
export type ResearchFieldStat = z.infer<typeof researchFieldStatSchema>;
export type ResearchData = z.infer<typeof researchDataSchema>;

function splitLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    if (character === '"') {
      if (quoted && line[index + 1] === '"') { cell += '"'; index += 1; }
      else quoted = !quoted;
    } else if (character === delimiter && !quoted) {
      cells.push(cell.trim()); cell = "";
    } else cell += character;
  }
  cells.push(cell.trim());
  return cells;
}

function parseDelimited(text: string, source: string, delimiter: string): ResearchRecord[] {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim());
  if (lines.length < 2) return [];
  const headers = splitLine(lines[0], delimiter).map((header, index) => header || `字段 ${index + 1}`);
  return lines.slice(1, 501).map((line, rowIndex) => {
    const cells = splitLine(line, delimiter);
    const fields = Object.fromEntries(headers.map((header, index) => [header, cells[index] ?? ""]));
    const textValue = Object.entries(fields).filter(([, value]) => value).map(([key, value]) => `${key}: ${value}`).join("；");
    return { id: `${source}-${rowIndex + 1}`, source: `${source} · 第 ${rowIndex + 1} 行`, text: textValue, fields, createdAt: new Date().toISOString() };
  });
}

function parseText(text: string, source: string): ResearchRecord[] {
  const blocks = text.split(/\n\s*\n/).map((block) => block.trim()).filter(Boolean).slice(0, 500);
  return blocks.map((block, index) => ({ id: `${source}-${index + 1}`, source: `${source} · 第 ${index + 1} 段`, text: block, fields: {}, createdAt: new Date().toISOString() }));
}

export function calculateResearchStats(records: ResearchRecord[]): ResearchFieldStat[] {
  const fields = [...new Set(records.flatMap((record) => Object.keys(record.fields)))];
  return fields.map((field) => {
    const answeredValues = records.map((record) => record.fields[field]?.trim() ?? "").filter(Boolean);
    const counts = new Map<string, number>();
    answeredValues.forEach((value) => counts.set(value, (counts.get(value) ?? 0) + 1));
    return {
      field,
      answered: answeredValues.length,
      missing: records.length - answeredValues.length,
      unique: counts.size,
      values: [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([value, count]) => ({ value, count })),
    };
  });
}

export function parseResearchFile(text: string, fileName: string): ResearchData {
  const lowerName = fileName.toLowerCase();
  const records = lowerName.endsWith(".csv")
    ? parseDelimited(text, fileName, ",")
    : lowerName.endsWith(".tsv")
      ? parseDelimited(text, fileName, "\t")
      : parseText(text, fileName);
  return { version: 1, importedAt: new Date().toISOString(), records, fieldStats: calculateResearchStats(records) };
}

export function summarizeResearchData(data: ResearchData): string {
  const stats = data.fieldStats.map((stat) => {
    const percentage = data.records.length ? Math.round((stat.answered / data.records.length) * 100) : 0;
    const values = stat.values.map((item) => `${item.value} (${item.count})`).join(", ");
    return `- ${stat.field}：已回答 ${stat.answered}/${data.records.length}（${percentage}%），缺失 ${stat.missing}，选项：${values || "无"}`;
  }).join("\n");
  const records = data.records.slice(-80).map((record) => `- ${record.id} [${record.source}] ${record.text}`).join("\n");
  return `研究资料统计：样本数 ${data.records.length}\n${stats || "暂无结构化字段"}\n原始记录：\n${records}`;
}
