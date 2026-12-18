import type { AssetAnalysis, InspirationAsset } from "./types";
import { API_KEY_HEADERS } from "@/lib/apiKeys";
import { QWEN_VISION_MODEL } from "@/lib/qwenVision";

type ImageAnalysisResult = Pick<AssetAnalysis, "suggestedName" | "visualSummary" | "designTypes" | "styles" | "colors" | "composition" | "scenarios" | "keywords">;

const DIRECT_VISION_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_DIRECT_IMAGE_BYTES = 14 * 1024 * 1024;

export async function analyzeImage(asset: InspirationAsset, apiKey: string): Promise<AssetAnalysis> {
  const original = asset.originalBlob;
  const imageBlob = original
    && DIRECT_VISION_MIME_TYPES.has(original.type)
    && original.size <= MAX_DIRECT_IMAGE_BYTES
    ? original
    : asset.thumbnailBlob;
  if (asset.kind === 'link' && !asset.previewImageUrl && !asset.originalBlob) throw new Error('未读取到封面图，请补充截图后再分析');
  const body = asset.kind === 'link' && !asset.originalBlob
    ? { imageUrl: asset.previewImageUrl, context: `${asset.linkTitle ?? ''}\n${asset.linkDescription ?? ''}` }
    : { imageDataUrl: await blobToDataUrl(imageBlob) };
  const response = await fetch("/api/inspiration/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json", [API_KEY_HEADERS.qwen]: apiKey },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(60000),
  });
  const payload = await response.json() as ImageAnalysisResult & { error?: string };
  if (!response.ok) throw new Error(payload.error ?? "图片分析失败");
  return { assetId: asset.id, status: "ready", ...payload, model: QWEN_VISION_MODEL, analyzedAt: new Date().toISOString(), errorSummary: null };
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("无法读取图片"));
    reader.onerror = () => reject(new Error("无法读取图片"));
    reader.readAsDataURL(blob);
  });
}
