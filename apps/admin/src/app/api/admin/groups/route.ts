import { NextResponse } from 'next/server';
import { z } from 'zod';
import { dbErrorResponse, parseJsonBody, requireAdminOrResponse } from '@/lib/admin-guard';
import { invalidateAllLeagueCaches } from '@/lib/cache';
import { createServiceSupabaseClient } from '@/lib/supabase';

const LeagueIdentitySchema = z.object({
  title: z.string().trim().min(2, 'اسم الدوري مطلوب'),
  teams_count_label: z.string().trim().min(1).default('دوري موحّد')
});

const LeagueIdentityPatchSchema = LeagueIdentitySchema.partial().extend({
  id: z.string().uuid()
});

/** Single-league title/identity creation or update (obsolete multi-group DELETE removed). */
export async function POST(request: Request) {
  const auth = await requireAdminOrResponse({ allowedRoles: ['super_admin', 'admin'] });
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = await parseJsonBody(request, LeagueIdentitySchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const db = createServiceSupabaseClient();
  const existing = await db
    .from('league_groups')
    .select('id')
    .order('sort_order', { ascending: true })
    .limit(1)
    .maybeSingle();

  const { data, error } = existing.data?.id
    ? await db
        .from('league_groups')
        .update(parsed.data)
        .eq('id', existing.data.id)
        .select('*')
        .single()
    : await db
        .from('league_groups')
        .insert({
          slug: 'egypt-foot7',
          title: parsed.data.title,
          teams_count_label: parsed.data.teams_count_label,
          sort_order: 1
        })
        .select('*')
        .single();

  if (error) return dbErrorResponse(error);

  await invalidateAllLeagueCaches();
  return NextResponse.json({ group: data }, { status: existing.data?.id ? 200 : 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireAdminOrResponse({ allowedRoles: ['super_admin', 'admin'] });
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = await parseJsonBody(request, LeagueIdentityPatchSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const { id, ...fields } = parsed.data;
  const db = createServiceSupabaseClient();
  const { data, error } = await db
    .from('league_groups')
    .update(fields)
    .eq('id', id)
    .select('*')
    .single();

  if (error) return dbErrorResponse(error, 'تعذر تحديث هوية الدوري', 'سجل الدوري غير موجود');

  await invalidateAllLeagueCaches();
  return NextResponse.json({ group: data });
}
