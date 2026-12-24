import { NextResponse } from 'next/server';
import { z } from 'zod';
import { isFanUserSuspended } from '@/lib/fan-helpers';
import { resolveFanProfileFromUser, upsertFanProfile } from '@/lib/fan-profile';
import { checkWriteRateLimit, getClientIp, rateLimitOrResponse } from '@/lib/ratelimit';
import {
  createPublicSupabaseClient,
  createServiceSupabaseClient,
  hasServiceSupabaseEnv,
  hasSupabaseEnv,
  isDemoFallbackAllowed
} from '@/lib/supabase';

const FanAuthSchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('signin'),
    email: z.string().trim().toLowerCase().email('صيغة البريد الإلكتروني غير صحيحة'),
    password: z.string().min(6, 'كلمة المرور غير صحيحة').max(72)
  }),
  z.object({
    mode: z.literal('signup'),
    email: z.string().trim().toLowerCase().email('صيغة البريد الإلكتروني غير صحيحة'),
    password: z.string().min(8, 'كلمة المرور يجب أن تكون 8 أحرف على الأقل').max(72),
    fullName: z.string().trim().min(2, 'يرجى إدخال اسم المشجع (حرفين على الأقل)').max(80),
    favClubId: z.string().uuid().optional().nullable()
  }),
  z.object({
    mode: z.literal('refresh'),
    refreshToken: z.string().trim().min(10, 'رمز التحديث غير صالح')
  })
]);

/**
 * Fan Email + Password Sign-In / Sign-Up / Token Refresh endpoint (Zero OTP required).
 * Creates confirmed Supabase Auth account via service_role (`email_confirm: true`) on signup,
 * and issues real Supabase access + refresh tokens so mobile fans stay signed in seamlessly.
 */
export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'بيانات الطلب غير صالحة' }, { status: 400 });
    }

    const parsed = FanAuthSchema.safeParse(body);
    if (!parsed.success) {
      const firstErr =
        Object.values(parsed.error.flatten().fieldErrors).flat()[0] ||
        'تأكد من إدخال البيانات بشكل صحيح';
      return NextResponse.json({ error: firstErr }, { status: 400 });
    }

    if (parsed.data.mode === 'signup') {
      const ipSignupLimited = await rateLimitOrResponse(
        `fan-signup:${ip}`,
        5,
        60,
        'عدد محاولات التسجيل كبير جداً، حاول مرة أخرى بعد دقيقة'
      );
      if (ipSignupLimited) return ipSignupLimited;
    }

    const rateKey =
      parsed.data.mode === 'refresh'
        ? `fan-refresh:${ip}`
        : `fan:${ip}:${parsed.data.email}`;
    const { allowed } = await checkWriteRateLimit(rateKey);
    if (!allowed) {
      return NextResponse.json(
        { error: 'عدد محاولات متكررة، حاول مرة أخرى بعد دقيقة' },
        { status: 429 }
      );
    }

    if (!hasSupabaseEnv() || !hasServiceSupabaseEnv()) {
      if (!isDemoFallbackAllowed()) {
        return NextResponse.json(
          { error: 'الخدمة غير مهيأة بالكامل في بيئة الإنتاج' },
          { status: 503 }
        );
      }
      if (parsed.data.mode === 'refresh') {
        return NextResponse.json({
          source: 'demo-fallback',
          accessToken: 'demo-fan-token',
          refreshToken: 'demo-refresh-token',
          fan: {
            id: 'demo-fan-1',
            email: 'fan@foot7.eg',
            full_name: 'مشجع FOOT7',
            fav_club_id: null
          }
        });
      }
      return NextResponse.json({
        source: 'demo-fallback',
        accessToken: 'demo-fan-token',
        refreshToken: 'demo-refresh-token',
        fan: {
          id: 'demo-fan-1',
          email: parsed.data.email,
          full_name:
            parsed.data.mode === 'signup'
              ? parsed.data.fullName
              : parsed.data.email.split('@')[0],
          fav_club_id: parsed.data.mode === 'signup' ? (parsed.data.favClubId ?? null) : null
        }
      });
    }

    const service = createServiceSupabaseClient();
    const publicClient = createPublicSupabaseClient();

    if (parsed.data.mode === 'refresh') {
      const { data: refreshed, error: refreshErr } = await publicClient.auth.refreshSession({
        refresh_token: parsed.data.refreshToken
      });
      if (refreshErr || !refreshed.session || !refreshed.user) {
        return NextResponse.json({ error: 'انتهت صلاحية الجلسة، سجل الدخول مجدداً' }, { status: 401 });
      }
      if (isFanUserSuspended(refreshed.user)) {
        return NextResponse.json(
          { error: 'تم إيقاف هذا الحساب من قبل الإدارة' },
          { status: 403 }
        );
      }
      const fan = await resolveFanProfileFromUser(refreshed.user);
      return NextResponse.json({
        source: 'supabase',
        accessToken: refreshed.session.access_token,
        refreshToken: refreshed.session.refresh_token,
        fan
      });
    }

    const { email, password } = parsed.data;

    if (parsed.data.mode === 'signup') {
      const { fullName, favClubId } = parsed.data;
      const { data: created, error: createErr } = await service.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          role: 'fan',
          full_name: fullName.trim(),
          fav_club_id: favClubId ?? null
        }
      });

      if (createErr || !created.user) {
        if (createErr?.message) {
          console.error('[api/v1/fan/auth signup]', createErr.message);
        }
        return NextResponse.json(
          { error: 'تعذر إتمام التسجيل — تأكد من البيانات أو جرّب تسجيل الدخول إذا كان لديك حساب مسجل بالفعل' },
          { status: 400 }
        );
      }

      const { data: signed, error: signErr } = await publicClient.auth.signInWithPassword({
        email,
        password
      });
      if (signErr || !signed.session) {
        // Prevent orphan auth.users rows if initial password login fails
        await service.auth.admin.deleteUser(created.user.id).catch(() => {});
        return NextResponse.json(
          { error: 'تعذر تفعيل جلسة الدخول للحساب الجديد، حاول مرة أخرى' },
          { status: 500 }
        );
      }

      const fan = await upsertFanProfile(
        created.user.id,
        email,
        fullName.trim(),
        favClubId ?? null
      );

      return NextResponse.json(
        {
          source: 'supabase',
          accessToken: signed.session.access_token,
          refreshToken: signed.session.refresh_token,
          fan
        },
        { status: 201 }
      );
    }

    const { data: authData, error: authErr } = await publicClient.auth.signInWithPassword({
      email,
      password
    });

    if (authErr || !authData.user || !authData.session) {
      const errMsg = authErr?.message?.toLowerCase() ?? '';
      if (errMsg.includes('banned')) {
        return NextResponse.json(
          { error: 'تم إيقاف هذا الحساب من قبل الإدارة' },
          { status: 403 }
        );
      }
      return NextResponse.json(
        { error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة' },
        { status: 401 }
      );
    }

    if (isFanUserSuspended(authData.user)) {
      return NextResponse.json(
        { error: 'تم إيقاف هذا الحساب من قبل الإدارة' },
        { status: 403 }
      );
    }

    const fan = await resolveFanProfileFromUser(authData.user);
    return NextResponse.json({
      source: 'supabase',
      accessToken: authData.session.access_token,
      refreshToken: authData.session.refresh_token,
      fan
    });
  } catch (err) {
    console.error('[api/v1/fan/auth] error:', err);
    return NextResponse.json({ error: 'تعذر إتمام عملية الدخول' }, { status: 500 });
  }
}
