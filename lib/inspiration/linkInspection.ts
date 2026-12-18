import { load } from 'cheerio';
import { isAllowedImageUrl } from './linkUrls';
export { normalizeLink, isAllowedPageUrl } from './linkUrls';

export function parseLinkPage(html: string, sourceUrl: string) {
  const $ = load(html);
  const meta = (name: string) => $(`meta[property="${name}"], meta[name="${name}"]`).first().attr('content')?.trim() ?? '';
  const title = (meta('og:title') || $('title').text()).replace(/\s*::\s*Behance\s*$/i, '').trim().slice(0, 160);
  if (!title || /access denied|just a moment|captcha/i.test(title)) throw new Error('页面未返回作品内容');
  const candidate = meta('og:image');
  return {
    title, description: (meta('og:description') || meta('description')).slice(0, 1500),
    previewImageUrl: isAllowedImageUrl(candidate) ? candidate : null, sourceUrl,
  };
}
