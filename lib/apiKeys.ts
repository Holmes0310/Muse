const STORAGE_KEY = "siri-ai-assistant:api-keys";

export const API_KEY_HEADERS = {
  deepseek: "x-deepseek-api-key",
  qwen: "x-qwen-api-key",
  baiduApiKey: "x-baidu-api-key",
  baiduSecretKey: "x-baidu-secret-key",
} as const;

export type ApiKeys = {
  deepseekApiKey: string;
  qwenApiKey: string;
  baiduApiKey: string;
  baiduSecretKey: string;
};

export const EMPTY_API_KEYS: ApiKeys = {
  deepseekApiKey: "",
  qwenApiKey: "",
  baiduApiKey: "",
  baiduSecretKey: "",
};

export function loadApiKeys(): ApiKeys {
  if (typeof window === "undefined") return EMPTY_API_KEYS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_API_KEYS;
    return { ...EMPTY_API_KEYS, ...JSON.parse(raw) };
  } catch {
    return EMPTY_API_KEYS;
  }
}

export function saveApiKeys(keys: ApiKeys) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
}

export function apiKeysToHeaders(keys: ApiKeys): Record<string, string> {
  const headers: Record<string, string> = {};
  if (keys.deepseekApiKey) headers[API_KEY_HEADERS.deepseek] = keys.deepseekApiKey;
  if (keys.qwenApiKey) headers[API_KEY_HEADERS.qwen] = keys.qwenApiKey;
  if (keys.baiduApiKey) headers[API_KEY_HEADERS.baiduApiKey] = keys.baiduApiKey;
  if (keys.baiduSecretKey) headers[API_KEY_HEADERS.baiduSecretKey] = keys.baiduSecretKey;
  return headers;
}
