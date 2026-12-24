import { NextResponse } from 'next/server';
import { z, type ZodError, type ZodTypeAny } from 'zod';
import { getAdminSession, type AdminSession } from './auth';
import { rateLimitOrResponse } from './ratelimit';
import type { AdminRole } from './roles';
import { hasServiceSupabaseEnv, hasSupabaseEnv } from './supabase';

const UuidSchema = z.string().uuid();

export interface AdminRateLimitConfig {
  scope?: string;
  max?: number;
  windowSec?: number;
}

export async function requireAdminOrResponse(options?: {
  allowedRoles?: readonly AdminRole[];
  rateLimit?: AdminRateLimitConfig | false;
}): Promise<
  { admin: AdminSession; errorResponse?: never } | { admin?: never; errorResponse: NextResponse }
> {
  if (!hasSupabaseEnv() || !hasServiceSupabaseEnv()) {
    return {
      errorResponse: NextResponse.json(
        { error: 'يرجى ضبط متغيرات Supabase ومفتاح SERVICE_ROLE أولاً' },
        { status: 503 }
      )
    };
  }
  const admin = await getAdminSession();
  if (!admin) {
    return {
      errorResponse: NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    };
  }
  if (options?.allowedRoles && !options.allowedRoles.includes(admin.role)) {
    return {
      errorResponse: NextResponse.json(
        { error: 'ليس لديك صلاحية تنفيذ هذا الإجراء' },
        { status: 403 }
      )
    };
  }
  if (options?.rateLimit !== false) {
    const scope = options?.rateLimit?.scope || 'admin-api';
    const max = options?.rateLimit?.max ?? 90;
    const windowSec = options?.rateLimit?.windowSec ?? 60;
    const limited = await rateLimitOrResponse(`${scope}:${admin.userId}`, max, windowSec);
    if (limited) {
      return { errorResponse: limited };
    }
  }
  return { admin };
}

export function requireSuperAdminOrResponse(rateLimit?: AdminRateLimitConfig | false) {
  return requireAdminOrResponse({ allowedRoles: ['super_admin'], rateLimit });
}

/** Logs raw provider/auth errors server-side while returning a sanitized client message. */
export function safeErrorResponse(
  logLabel: string,
  err: { message?: string; code?: string } | string | null | undefined,
  fallbackMessage: string,
  status = 400
) {
  const detail = typeof err === 'string' ? err : err?.message;
  if (detail) {
    console.error(`[${logLabel}]`, typeof err === 'object' && err?.code ? err.code : '', detail);
  }
  return NextResponse.json({ error: fallbackMessage }, { status });
}

export function zodErrorResponse(
  err: ZodError,
  fallback = 'البيانات المدخلة غير مكتملة أو غير صالحة'
) {
  const flat = err.flatten();
  const firstMsg = Object.values(flat.fieldErrors).flat()[0] || flat.formErrors[0] || fallback;
  return NextResponse.json({ error: firstMsg, details: flat }, { status: 400 });
}

export async function parseJsonBody<T extends ZodTypeAny>(
  request: Request,
  schema: T
): Promise<
  { data: z.infer<T>; errorResponse?: never } | { data?: never; errorResponse: NextResponse }
> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return {
      errorResponse: NextResponse.json({ error: 'صيغة JSON المرسلة غير صالحة' }, { status: 400 })
    };
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return { errorResponse: zodErrorResponse(parsed.error) };
  }
  return { data: parsed.data };
}

export function validateUuidParam(
  value: string | null,
  missingMessage: string
): { id: string; errorResponse?: never } | { id?: never; errorResponse: NextResponse } {
  if (!value) {
    return { errorResponse: NextResponse.json({ error: missingMessage }, { status: 400 }) };
  }
  const parsed = UuidSchema.safeParse(value);
  if (!parsed.success) {
    return {
      errorResponse: NextResponse.json({ error: 'صيغة المعرف (UUID) غير صالحة' }, { status: 400 })
    };
  }
  return { id: parsed.data };
}

export function dbErrorResponse(
  err: { code?: string; message?: string } | null,
  fallback = 'حدث خطأ في قاعدة البيانات',
  notFoundMessage = 'العنصر غير موجود'
) {
  if (err?.code === 'PGRST116') {
    return NextResponse.json({ error: notFoundMessage }, { status: 404 });
  }
  if (err?.code === '23503') {
    return NextResponse.json(
      { error: 'لا يمكن إتمام العملية لوجود ارتباطات نشطة في قاعدة البيانات' },
      { status: 409 }
    );
  }
  if (err?.code === '23505') {
    return NextResponse.json({ error: 'هذا السجل مسجل بالفعل' }, { status: 409 });
  }
  if (err?.code === '22P02') {
    return NextResponse.json({ error: 'صيغة المعرف أو البيانات غير صالحة' }, { status: 400 });
  }
  if (err?.message) {
    console.error('[dbErrorResponse]', err.code ?? 'UNKNOWN', err.message);
  }
  return NextResponse.json({ error: fallback }, { status: 500 });
}
