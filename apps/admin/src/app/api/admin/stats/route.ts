import { NextResponse } from 'next/server';
import { z } from 'zod';
import { dbErrorResponse, parseJsonBody, requireAdminOrResponse } from '@/lib/admin-guard';
import { invalidateAllLeagueCaches } from '@/lib/cache';
import { createServiceSupabaseClient } from '@/lib/supabase';

const StatsPatchSchema = z.object({
  total_goals: z.number().int().min(0),
  avg_goals: z.number().min(0),
  clean_sheets: z.number().int().min(0),
  yellow_cards: z.number().int().min(0),
  red_cards: z.number().int().min(0)
});

export async function PATCH(request: Request) {
  const auth = await requireAdminOrResponse({
    allowedRoles: ['super_admin', 'admin', 'match_operator']
  });
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = await parseJsonBody(request, StatsPatchSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const db = createServiceSupabaseClient();
  const { data, error } = await db
    .from('league_stats')
    .upsert({ id: 'default', ...parsed.data, updated_at: new Date().toISOString() })
    .select('*')
    .single();
  if (error || !data) return dbErrorResponse(error);

  await invalidateAllLeagueCaches([], ['league']);
  return NextResponse.json({ stats: data });
}
