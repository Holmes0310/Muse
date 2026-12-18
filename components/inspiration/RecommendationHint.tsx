"use client";

import { Images } from "lucide-react";

export function RecommendationHint({ count, onOpen }: { count: number; onOpen: () => void }) {
  if (!count) return null;
  return <button type="button" onClick={onOpen} className="muse-radius-capsule fixed right-6 top-20 z-40 flex h-10 items-center gap-2 border border-white/10 bg-black/55 px-4 text-sm text-zinc-200 shadow-xl backdrop-blur-2xl hover:bg-black/75"><Images size={16} className="text-violet-300" />找到 {count} 个相关参考</button>;
}
