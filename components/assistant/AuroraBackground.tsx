"use client";

import Aurora from "@/components/Aurora";

export function AuroraBackground() {
  return (
    <div className="fixed inset-0 -z-10">
      <Aurora colorStops={["#2b0b3f", "#7c3aed", "#38bdf8"]} amplitude={1.2} blend={0.6} />
    </div>
  );
}
