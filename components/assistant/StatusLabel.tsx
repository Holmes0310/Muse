import ShinyText from "@/components/ShinyText";

import type { AppState } from "./types";

export function StatusLabel({ appState }: { appState: AppState }) {
  const label =
    appState === "thinking"
      ? "正在梳理"
      : appState === "speaking"
        ? "正在回应"
        : appState === "error"
          ? "遇到了一点问题"
          : "准备倾听";

  return <ShinyText text={label} speed={1.6} className="text-4xl font-sans sm:text-5xl" />;
}
