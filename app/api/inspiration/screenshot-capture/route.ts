import { homedir } from 'node:os';
import { join } from 'node:path';
import { ScreenshotCollector } from '@/lib/inspiration/capture/collector';
import { isLocalCaptureRequest } from '@/lib/inspiration/capture/guard';
import { isMacScreenshot } from '@/lib/inspiration/capture/macMetadata';
import { isLoopbackListener } from '@/lib/inspiration/capture/localListener';
import { moveCaptureToTrash } from '@/lib/inspiration/capture/trash';

export const runtime = 'nodejs';
const local = globalThis as typeof globalThis & { museDesktopCapture?: ScreenshotCollector };
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request: Request) {
  if (!isLocalCaptureRequest(request, true)) return reply({ error: '截图收集仅允许从本机 Muse 页面使用。' }, 403);
  try {
    const raw = await request.text();
    if (raw.length > 4096) return reply({ error: '请求过大。' }, 400);
    const body = JSON.parse(raw) as { action?: string; token?: string; id?: string; cleanupDesktop?: boolean };
    const reason = process.platform !== 'darwin' ? '截图收集目前支持本机 macOS。'
      : process.env.MUSE_DESKTOP_CAPTURE === '0' ? '截图收集已由本机服务关闭。'
      : !(await isLoopbackListener(Number(new URL(request.url).port || '80'))) ? '请使用 npm run dev 或 npm start 启动本机 Muse。' : null;
    if (body.action === 'status') return reply({ available: !reason, reason });
    if (reason) return reply({ error: reason }, 403);
    const collector = local.museDesktopCapture ??= new ScreenshotCollector(join(homedir(), 'Desktop'), isMacScreenshot, Date.now, moveCaptureToTrash);
    if (body.action === 'start') return reply({ token: await collector.start(body.cleanupDesktop === true) });
    if (typeof body.token !== 'string') return reply({ error: '无有效收集会话。' }, 401);
    if (body.action === 'poll') return reply({ items: await collector.poll(body.token) });
    if (body.action === 'stop') { collector.stop(body.token); return reply({ stopped: true }); }
    if (body.action === 'ack' && typeof body.id === 'string') return reply({ saved: true, ...await collector.acknowledge(body.token, body.id) });
    return reply({ error: '未知操作。' }, 400);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code) return reply({ error: '无法读取桌面截图，请检查 macOS 对运行 Muse 的应用授予的桌面访问权限。' }, 400);
    return reply({ error: error instanceof Error ? error.message : '收集失败。' }, 400);
  }
}
