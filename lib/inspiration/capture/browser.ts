import { inspirationDb } from '../db';
import { fingerprintFile } from '../fingerprint';
import { createThumbnail } from '../thumbnail';
import { saveCapture } from './saveCapture';
import { ScreenshotCaptureClient, type CaptureAction, type CapturePayload, type CaptureResponse } from './client';

export function createBrowserCaptureClient() {
  return new ScreenshotCaptureClient({
    request: async (action: CaptureAction, payload?: CapturePayload): Promise<CaptureResponse> => {
      const response = await fetch('/api/inspiration/screenshot-capture', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Muse-Capture': '1' },
        body: JSON.stringify({ action, ...payload }), cache: 'no-store',
        keepalive: action === 'stop', signal: AbortSignal.timeout(12000),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || '无法连接截图收集服务，请重试。');
      return result;
    },
    prepare: async (item) => {
      const bytes = Uint8Array.from(atob(item.base64), (char) => char.charCodeAt(0));
      const file = new File([bytes], item.name, { type: item.mimeType, lastModified: item.lastModified });
      const thumbnail = await createThumbnail(file);
      return { file, thumbnail, fingerprint: await fingerprintFile(file, file.name) };
    },
    save: ({ file, fingerprint, thumbnail }) => saveCapture(inspirationDb, file, fingerprint, thumbnail),
  });
}
