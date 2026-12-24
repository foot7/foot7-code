import { NextResponse, type NextRequest } from 'next/server';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function parseUrlHost(rawUrl: string | null): { host: string; protocol: string } | null {
  if (!rawUrl || rawUrl === 'null') return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return { host: parsed.host.toLowerCase(), protocol: parsed.protocol };
  } catch {
    return null;
  }
}

function getExpectedHosts(request: NextRequest): Set<string> {
  const hosts = new Set<string>();
  const addHost = (val: string | null) => {
    if (!val) return;
    const first = val.split(',')[0]?.trim().toLowerCase();
    if (first) hosts.add(first);
  };
  addHost(request.headers.get('x-forwarded-host'));
  addHost(request.headers.get('host'));
  addHost(request.nextUrl.host);
  const configuredUrl = process.env.NEXT_PUBLIC_SITE_URL || process.env.VERCEL_URL;
  if (configuredUrl) {
    const normalized = /^https?:\/\//i.test(configuredUrl)
      ? configuredUrl
      : `https://${configuredUrl}`;
    const parsed = parseUrlHost(normalized);
    if (parsed) hosts.add(parsed.host);
  }
  return hosts;
}

/**
 * Defense-in-depth CSRF verification for cookie-authenticated Admin APIs:
 * enforces same-origin `Origin` / `Referer` on state-changing requests.
 */
export function middleware(request: NextRequest) {
  if (!MUTATING_METHODS.has(request.method.toUpperCase())) {
    return NextResponse.next();
  }

  const originHeader = request.headers.get('origin');
  const refererHeader = request.headers.get('referer');
  const expectedHosts = getExpectedHosts(request);

  if (originHeader !== null) {
    const parsedOrigin = parseUrlHost(originHeader);
    if (!parsedOrigin || !expectedHosts.has(parsedOrigin.host)) {
      return NextResponse.json(
        { error: 'طلب مرفوض أمنياً — مصدر الطلب (Origin) غير مصرح به' },
        { status: 403 }
      );
    }
    return NextResponse.next();
  }

  if (refererHeader) {
    const parsedReferer = parseUrlHost(refererHeader);
    if (!parsedReferer || !expectedHosts.has(parsedReferer.host)) {
      return NextResponse.json(
        { error: 'طلب مرفوض أمنياً — مرجع الطلب (Referer) غير مصرح به' },
        { status: 403 }
      );
    }
    return NextResponse.next();
  }

  // Require explicit Origin or Referer for browser mutations in production
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json(
      { error: 'طلب مرفوض أمنياً — ترويسة التحقق من المصدر مفقودة' },
      { status: 403 }
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/api/admin/:path*']
};
