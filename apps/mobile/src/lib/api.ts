import type {
  AppAboutSettings,
  Club,
  FanUser,
  LeagueStats,
  MatchRecord,
  NewsArticle,
  Player
} from '../types';

const API_BASE = (process.env.EXPO_PUBLIC_API_BASE_URL || 'https://admin-eta-plum-51.vercel.app')
  .trim()
  .replace(/\/+$/, '');
const REQUEST_TIMEOUT_MS = 12_000;

let realtimeSyncVersion = '';

export function setRealtimeSyncVersion(version: string | number) {
  const sanitized = String(version ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 24);
  if (sanitized) {
    realtimeSyncVersion = sanitized;
  }
}

function appendSyncVersion(path: string): string {
  if (!realtimeSyncVersion) return path;
  return `${path}${path.includes('?') ? '&' : '?'}v=${encodeURIComponent(realtimeSyncVersion)}`;
}

export class ApiRequestError extends Error {
  readonly status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.status = status;
  }
}

/** Validates that external links only open trusted http/https web URLs. */
export function isSafeExternalHttpUrl(url?: string | null): boolean {
  const raw = String(url ?? '').trim();
  return /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(raw);
}

interface HttpRequestOptions {
  method?: 'GET' | 'POST';
  headers?: Record<string, string>;
  body?: unknown;
  externalSignal?: AbortSignal;
  appendSync?: boolean;
  parseErrorMessage?: boolean;
  fallbackHttpError?: (status: number) => string;
  timeoutErrorMessage?: string;
  networkErrorMessage?: string;
}

/** Shared HTTP client wrapper centralizing AbortController timeout chaining and typed API errors. */
async function requestJson<T>(path: string, opts: HttpRequestOptions = {}): Promise<T> {
  if (opts.externalSignal?.aborted) {
    throw new ApiRequestError('تم إلغاء الطلب');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  const onExternalAbort = () => controller.abort();
  if (opts.externalSignal) {
    opts.externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const targetPath = opts.appendSync ? appendSyncVersion(path) : path;
    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(opts.headers ?? {})
    };

    const res = await fetch(`${API_BASE}${targetPath}`, {
      method: opts.method ?? 'GET',
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: controller.signal
    });

    if (!res.ok) {
      let msg = opts.fallbackHttpError
        ? opts.fallbackHttpError(res.status)
        : `تعذر تحميل البيانات (${res.status})`;
      if (opts.parseErrorMessage) {
        const json = (await res.json().catch(() => null)) as { error?: string } | null;
        if (json?.error) msg = json.error;
      }
      throw new ApiRequestError(msg, res.status);
    }

    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof ApiRequestError) throw err;
    if ((err as { name?: string })?.name === 'AbortError') {
      throw new ApiRequestError(opts.timeoutErrorMessage ?? 'انتهت مهلة الاتصال بالخادم، اسحب للتحديث');
    }
    throw new ApiRequestError(opts.networkErrorMessage ?? 'تعذر الاتصال بالسيرفر، تأكد من تشغيل الشبكة');
  } finally {
    clearTimeout(timer);
    opts.externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

async function fetchEdgeJson<T>(path: string, externalSignal?: AbortSignal): Promise<T> {
  return requestJson<T>(path, {
    externalSignal,
    appendSync: true
  });
}

export const foot7Api = {
  getHome: (signal?: AbortSignal) =>
    fetchEdgeJson<{ matches: MatchRecord[]; news: NewsArticle[] }>('/api/v1/home', signal),

  getAbout: (signal?: AbortSignal) =>
    fetchEdgeJson<{ about: AppAboutSettings }>('/api/v1/about', signal),

  getLeagueOverview: (group = 'group1', signal?: AbortSignal) =>
    fetchEdgeJson<{
      activeGroupSlug: string;
      standings: Club[];
      recentMatches: MatchRecord[];
      stats: LeagueStats;
      topScorers: Player[];
      topAssists: Player[];
    }>(`/api/v1/league/overview?group=${encodeURIComponent(group)}`, signal),

  getMatchesByDay: (day = 'الكل', signal?: AbortSignal) =>
    fetchEdgeJson<{ day: string; availableDays?: string[]; matches: MatchRecord[] }>(
      `/api/v1/matches?day=${encodeURIComponent(day)}`,
      signal
    ),

  getClubs: (group = 'all', signal?: AbortSignal) =>
    fetchEdgeJson<{ clubs: Club[] }>(
      `/api/v1/clubs?group=${encodeURIComponent(group)}`,
      signal
    ),

  getClubDetail: (idOrSlug: string, signal?: AbortSignal) =>
    fetchEdgeJson<{
      club: Club;
      players: Player[];
      staff: { id: string; name: string; role: string; avatar_url?: string | null }[];
      achievements: { id: string; title: string; season_year: string }[];
      media: { id: string; media_type: 'photo' | 'video'; media_url: string; title?: string }[];
    }>(`/api/v1/clubs/${encodeURIComponent(idOrSlug)}`, signal),

  getPlayers: (signal?: AbortSignal) =>
    fetchEdgeJson<{ players: Player[] }>('/api/v1/players', signal),

  getPlayerDetail: (idOrSlug: string, signal?: AbortSignal) =>
    fetchEdgeJson<{ player: Player }>(`/api/v1/players/${encodeURIComponent(idOrSlug)}`, signal),

  authenticateFan: async (payload: {
    mode: 'signin' | 'signup';
    email: string;
    password: string;
    fullName?: string;
    favClubId?: string | null;
  }): Promise<{ fan: FanUser; accessToken: string; refreshToken?: string }> =>
    postFanAuth(payload, 'تعذر تسجيل الدخول'),

  refreshFanSession: async (
    refreshToken: string
  ): Promise<{ fan: FanUser; accessToken: string; refreshToken?: string }> =>
    postFanAuth({ mode: 'refresh', refreshToken }, 'انتهت جلسة المشجع'),

  verifyFanSession: async (accessToken: string): Promise<{ fan: FanUser }> =>
    requestJson<{ fan: FanUser }>('/api/v1/fan/me', {
      headers: { Authorization: `Bearer ${accessToken}` },
      fallbackHttpError: () => 'انتهت جلسة المشجع',
      timeoutErrorMessage: 'تعذر التحقق من الجلسة حالياً',
      networkErrorMessage: 'تعذر التحقق من الجلسة حالياً'
    })
};

async function postFanAuth(
  body: Record<string, unknown>,
  fallbackError: string
): Promise<{ fan: FanUser; accessToken: string; refreshToken?: string }> {
  return requestJson<{ fan: FanUser; accessToken: string; refreshToken?: string }>('/api/v1/fan/auth', {
    method: 'POST',
    body,
    parseErrorMessage: true,
    fallbackHttpError: () => fallbackError,
    timeoutErrorMessage: 'تعذر الاتصال بالسيرفر لتسجيل الدخول',
    networkErrorMessage: 'تعذر الاتصال بالسيرفر لتسجيل الدخول'
  });
}
