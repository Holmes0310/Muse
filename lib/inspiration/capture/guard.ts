export function isLocalCaptureRequest(request: Request, enabled: boolean) {
  if (!enabled || request.headers.get('x-muse-capture') !== '1') return false;
  try {
    const origin = new URL(request.headers.get('origin') ?? '');
    const target = new URL(request.url);
    const loopback = ['localhost', '127.0.0.1', '[::1]'];
    // Next.js canonicalizes loopback IPs in request.url; Host retains the browser's origin.
    return origin.protocol === 'http:' && target.protocol === 'http:' &&
      loopback.includes(origin.hostname) && loopback.includes(target.hostname) &&
      origin.host === request.headers.get('host') && origin.port === target.port;
  } catch { return false; }
}
