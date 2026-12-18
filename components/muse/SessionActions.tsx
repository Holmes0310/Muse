"use client";

import type { MuseModel } from "@/lib/brainstorm/types";
import { ModelPicker } from "./ModelPicker";

export function SessionActions({
  model,
  onModelChange,
}: {
  model: MuseModel;
  onModelChange: (model: MuseModel) => void;
}) {
  return (
    <div className="w-52">
      <ModelPicker model={model} onModelChange={onModelChange} />
    </div>
  );
}
