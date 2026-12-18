export function normalizeLink(input: string): string {
  const url = new URL(input.trim());
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) throw new Error('请输入不含账号信息的 HTTP 或 HTTPS 链接');
  url.hash = '';
  if (['www.behance.net', 'behance.net'].includes(url.hostname)) {
    const project = url.pathname.match(/^\/gallery\/(\d+)/);
    if (project) return `https://www.behance.net/gallery/${project[1]}`;
  }
  for (const key of [...url.searchParams.keys()]) {
    if (key.startsWith('utm_') || key === 'tracking_source') url.searchParams.delete(key);
  }
  return url.toString();
}

export function isAllowedPageUrl(input: string): boolean {
  try {
    const url = new URL(input);
    return url.protocol === 'https:' && !url.port && !url.username && !url.password
      && ['www.behance.net', 'behance.net'].includes(url.hostname) && /^\/gallery\/\d+/.test(url.pathname);
  } catch { return false; }
}

export function isAllowedImageUrl(input: string): boolean {
  try {
    const url = new URL(input);
    return url.protocol === 'https:' && !url.port && !url.username && !url.password
      && url.hostname === 'mir-s3-cdn-cf.behance.net';
  } catch { return false; }
}
