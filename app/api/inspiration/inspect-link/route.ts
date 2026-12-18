import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isAllowedPageUrl, parseLinkPage } from '@/lib/inspiration/linkInspection';

const requestSchema = z.object({ url: z.string().url().max(2000) });

export async function POST(request: NextRequest) {
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "链接格式无效" }, { status: 400 });
  if (!isAllowedPageUrl(parsed.data.url)) return NextResponse.json({ error: '链接可保存；当前自动读取仅支持 Behance 作品，可为其他网站补充截图。' }, { status: 400 });
  try {
    let url = parsed.data.url;
    const signal = AbortSignal.timeout(12000);
    for (let redirects = 0; redirects < 4; redirects++) {
      const response = await fetch(url, { headers: { 'User-Agent': 'Muse-Inspiration/0.1', Accept: 'text/html' }, signal, redirect: 'manual' });
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        await response.body?.cancel();
        if (!location) throw new Error('网页跳转失败');
        url = new URL(location, url).href;
        if (!isAllowedPageUrl(url)) throw new Error('页面跳转到登录页或不支持的地址');
        continue;
      }
      if (!response.ok) { await response.body?.cancel(); throw new Error(`网页返回 HTTP ${response.status}`); }
      if (!response.headers.get('content-type')?.includes('text/html')) { await response.body?.cancel(); throw new Error('网页未返回 HTML 内容'); }
      const reader = response.body?.getReader();
      if (!reader) throw new Error('网页内容为空');
      const chunks: Uint8Array[] = []; let total = 0;
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          total += value.byteLength;
          if (total > 4_000_000) throw new Error('页面过大，请补充截图');
          chunks.push(value);
        }
      } finally { await reader.cancel(); }
      return NextResponse.json(parseLinkPage(Buffer.concat(chunks).toString('utf8'), url));
    }
    throw new Error('网页跳转次数过多');
  } catch (error) {
    const message = error instanceof TypeError ? 'Muse 无法连接 Behance，请检查服务端网络或代理配置'
      : error instanceof Error && error.name !== 'TimeoutError' ? error.message : '读取超时，请检查本机网络后重试';
    return NextResponse.json({ error: `${message}。链接已保留，可稍后重试或补充截图。` }, { status: 502 });
  }
}
