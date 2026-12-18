import type { MuseModel } from "./brainstorm/types";

export const DEFAULT_MUSE_MODEL: MuseModel = "deepseek-v4-pro";

export const MUSE_MODEL_OPTIONS: ReadonlyArray<{
  value: MuseModel;
  label: string;
  description: string;
}> = [
  {
    value: "deepseek-v4-pro",
    label: "DeepSeek V4 Pro",
    description: "默认，适合需要深入推演的设计讨论",
  },
  {
    value: "deepseek-v4-flash",
    label: "DeepSeek V4 Flash",
    description: "响应更快，适合快速澄清和轻量讨论",
  },
  {
    value: "qwen3.6-flash",
    label: "千问 Qwen3.6 Flash",
    description: "支持识图，适合界面分析与视觉设计讨论",
  },
];

export function isMuseModel(value: unknown): value is MuseModel {
  return MUSE_MODEL_OPTIONS.some((option) => option.value === value);
}
