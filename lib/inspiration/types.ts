export type AnalysisStatus = "pending" | "processing" | "ready" | "failed";
export type FeedbackAction = "used" | "irrelevant";
export type InspirationSystemView = "all" | "unreviewed" | "recent" | "wander" | "trash";

export type LibrarySelection =
  | { kind: "system"; view: InspirationSystemView }
  | { kind: "library"; sourceId: string };

export type LibrarySource = {
  id: string;
  displayName: string;
  directoryHandle?: FileSystemDirectoryHandle;
  kind?: "folder" | "uploads";
  createdAt: string;
  lastScannedAt: string | null;
  permissionState: PermissionState;
  removedAt: string | null;
};

export type InspirationAsset = {
  id: string;
  sourceId: string;
  kind?: "image" | "link";
  fingerprint: string;
  relativePath: string;
  fileName: string;
  displayName?: string | null;
  sourceUrl?: string | null;
  linkTitle?: string | null;
  linkDescription?: string | null;
  previewImageUrl?: string | null;
  organizationConfirmedAt?: string | null;
  userDesignTypes?: string[];
  userTags?: string[];
  mimeType: string;
  width: number;
  height: number;
  fileSize: number;
  fileLastModified: number;
  thumbnailBlob: Blob;
  originalBlob?: Blob;
  available: boolean;
  createdAt: string;
  updatedAt: string;
  firstViewedAt: string | null;
  lastUsedAt: string | null;
  trashedAt: string | null;
};

export type AssetAnalysis = {
  assetId: string;
  suggestedName?: string;
  status: AnalysisStatus;
  visualSummary: string;
  designTypes: string[];
  styles: string[];
  colors: string[];
  composition: string[];
  scenarios: string[];
  keywords: string[];
  model: string | null;
  analyzedAt: string | null;
  errorSummary: string | null;
};

export type RecommendationFeedback = {
  id: string;
  assetId: string;
  sessionId: string;
  action: FeedbackAction;
  requirementSnapshot: string;
  createdAt: string;
};

export type SessionReference = {
  sessionId: string;
  assetId: string;
  recommendationReason: string;
  attachedAt: string;
};
