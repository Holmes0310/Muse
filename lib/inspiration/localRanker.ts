import type { AssetAnalysis, InspirationAsset } from "./types";

export type RankedLocalAsset = {
  asset: InspirationAsset;
  score: number;
  reason: string;
};

export function rankLocalAssets({
  query,
  assets,
  analyses,
  irrelevantAssetIds,
  limit = 6,
}: {
  query: string;
  assets: InspirationAsset[];
  analyses: Map<string, AssetAnalysis>;
  irrelevantAssetIds: Set<string>;
  limit?: number;
}): RankedLocalAsset[] {
  const queryTokens = tokenize(query);
  if (!queryTokens.length) return [];

  return assets
    .filter((asset) => asset.available && !asset.trashedAt && !irrelevantAssetIds.has(asset.id))
    .map((asset) => {
      const analysis = analyses.get(asset.id);
      const pathText = `${asset.displayName || ''} ${asset.linkTitle || ''} ${asset.fileName} ${asset.relativePath}`.toLowerCase();
      const confirmedTags = asset.organizationConfirmedAt ? [...(asset.userDesignTypes || []), ...(asset.userTags || [])] : [];
      const userMatches = confirmedTags.filter((tag) => queryTokens.some((token) => tag.toLowerCase().includes(token)));
      const analysisText = analysis
        ? [analysis.visualSummary, asset.linkDescription || '', ...(analysis.keywords || []), ...(asset.organizationConfirmedAt ? [] : analysis.designTypes || []), ...(analysis.styles || []), ...(analysis.colors || []), ...(analysis.scenarios || [])]
            .join(" ")
            .toLowerCase()
        : "";
      const pathMatches = queryTokens.filter((token) => pathText.includes(token));
      const analysisMatches = queryTokens.filter((token) => analysisText.includes(token));
      const score = pathMatches.length * 3 + analysisMatches.length * 3 + userMatches.length * 6;
      const reason = userMatches.length
        ? `用户确认的“${userMatches.slice(0, 3).join('、')}”与当前需求相关${analysis?.composition?.length ? `，可对照参考其${analysis.composition.slice(0, 2).join('、')}。` : '，可打开原参考核对细节。'}`
        : pathMatches.length
        ? `文件名或文件夹与“${pathMatches.slice(0, 3).join("、")}”相关`
        : `分析内容中的“${analysisMatches.slice(0, 3).join('、')}”与当前需求相关${analysis?.composition?.length ? `，可参考${analysis.composition.slice(0, 2).join('、')}。` : '。'}`;
      return { asset, score, reason };
    })
    .filter((item) => item.score >= 3)
    .sort((a, b) => b.score - a.score || a.asset.fileName.localeCompare(b.asset.fileName))
    .slice(0, limit);
}

function tokenize(input: string) {
  const stopWords = new Set(["设计", "应用", "产品", "用户", "参考", "当前", "功能", "页面", "界面", "项目", "图片", "素材", "相关", "希望", "想做", "一款", "一个", "我的", "需要", "可以", "帮助"]);
  const baseTokens = input
    .normalize("NFKC")
    .toLowerCase()
    .split(/[\s,，。.!！？:：;；/\\_-]+/)
    .map((token) => token.trim())
    .filter((token) => token.length >= 2);
  const expanded = baseTokens.flatMap((token) => {
    if (!/^[\p{Script=Han}]+$/u.test(token)) return [token];
    const grams = [token];
    for (const size of [2, 3, 4]) {
      for (let index = 0; index <= token.length - size; index += 1) {
        grams.push(token.slice(index, index + size));
      }
    }
    return grams;
  });
  return Array.from(new Set(expanded)).filter((token) => !stopWords.has(token));
}
