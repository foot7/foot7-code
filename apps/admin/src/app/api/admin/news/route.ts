import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  dbErrorResponse,
  parseJsonBody,
  requireAdminOrResponse,
  validateUuidParam
} from '@/lib/admin-guard';
import { invalidateAllLeagueCaches } from '@/lib/cache';
import { createServiceSupabaseClient } from '@/lib/supabase';

const NewsCreateSchema = z.object({
  slug: z.string().trim().min(2),
  club_id: z.string().uuid().nullable().optional(),
  badge: z.string().trim().min(1).default('مميز').catch('مميز'),
  category: z.string().default('أخبار الدوري'),
  title: z.string().trim().min(2, 'عنوان الخبر مطلوب (حرفين على الأقل)'),
  excerpt: z.string().trim().min(2, 'نص الخبر مطلوب (حرفين على الأقل)'),
  full_body: z.string().trim().min(2),
  tag: z.string().default('#FOOT7_League'),
  image_key: z.string().default('newsPitch'),
  image_url: z.string().url().nullable().optional(),
  views_label: z.string().default(''),
  time_label: z.string().optional()
});

const NewsPatchSchema = NewsCreateSchema.partial().extend({
  id: z.string().uuid()
});

export async function POST(request: Request) {
  const auth = await requireAdminOrResponse({ allowedRoles: ['super_admin', 'admin', 'editor'] });
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = await parseJsonBody(request, NewsCreateSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const nowLabel =
    parsed.data.time_label?.trim() && parsed.data.time_label.trim() !== 'الآن'
      ? parsed.data.time_label.trim()
      : new Date().toLocaleDateString('ar-EG', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          timeZone: 'Africa/Cairo'
        });

  const db = createServiceSupabaseClient();

  // Prevent duplicate news creation on rapid double-clicks / retries within 10s
  const recentThreshold = new Date(Date.now() - 10_000).toISOString();
  const [bySlugRes, recentDupRes] = await Promise.all([
    db.from('news').select('*').eq('slug', parsed.data.slug).maybeSingle(),
    db
      .from('news')
      .select('*')
      .eq('title', parsed.data.title)
      .gte('published_at', recentThreshold)
      .order('published_at', { ascending: false })
      .limit(1)
      .maybeSingle()
  ]);

  const existingDuplicate = bySlugRes.data ?? recentDupRes.data ?? null;
  if (existingDuplicate) {
    return NextResponse.json({ article: existingDuplicate, deduplicated: true });
  }

  const { data, error } = await db
    .from('news')
    .insert({ ...parsed.data, views_label: parsed.data.views_label ?? '', time_label: nowLabel })
    .select('*')
    .single();

  if (error?.code === '23505') {
    const existingOnRace = await db
      .from('news')
      .select('*')
      .eq('slug', parsed.data.slug)
      .maybeSingle();
    if (existingOnRace.data) {
      return NextResponse.json({ article: existingOnRace.data, deduplicated: true });
    }
  }

  if (error || !data) return dbErrorResponse(error);

  await invalidateAllLeagueCaches(['snap:home'], ['news', 'home']);
  return NextResponse.json({ article: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireAdminOrResponse({ allowedRoles: ['super_admin', 'admin', 'editor'] });
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = await parseJsonBody(request, NewsPatchSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const { id, ...fields } = parsed.data;
  const db = createServiceSupabaseClient();
  const { data, error } = await db
    .from('news')
    .update(fields)
    .eq('id', id)
    .select('*')
    .single();
  if (error || !data) return dbErrorResponse(error, 'تعذر تعديل الخبر', 'الخبر غير موجود');

  await invalidateAllLeagueCaches(['snap:home'], ['news', 'home']);
  return NextResponse.json({ article: data });
}

export async function DELETE(request: Request) {
  const auth = await requireAdminOrResponse({ allowedRoles: ['super_admin', 'admin', 'editor'] });
  if (auth.errorResponse) return auth.errorResponse;

  const valid = validateUuidParam(
    new URL(request.url).searchParams.get('id'),
    'معرف الخبر مطلوب'
  );
  if (valid.errorResponse) return valid.errorResponse;

  const db = createServiceSupabaseClient();
  const { error } = await db.from('news').delete().eq('id', valid.id).select('id').single();
  if (error) return dbErrorResponse(error, 'تعذر حذف الخبر', 'الخبر غير موجود');

  await invalidateAllLeagueCaches(['snap:home'], ['news', 'home']);
  return NextResponse.json({ deleted: true, id: valid.id });
}
