import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminOrResponse, zodErrorResponse } from '@/lib/admin-guard';
import { invalidateAllLeagueCaches } from '@/lib/cache';
import { recalculateLeagueStandings } from '@/lib/standings';
import { createServiceSupabaseClient } from '@/lib/supabase';

const RecalcBodySchema = z.object({
  mode: z.enum(['sort', 'from_matches']).default('sort'),
  qualifyCount: z.number().int().min(0).max(20).optional(),
  playoffCount: z.number().int().min(0).max(20).optional()
});

/**
 * Automatically computes (optional from finished matches) & sorts standings
 * with flexible qualification/playoff counts that scale to any team count.
 */
export async function POST(request: Request) {
  const auth = await requireAdminOrResponse({
    allowedRoles: ['super_admin', 'admin', 'match_operator'],
    rateLimit: { scope: 'admin-heavy', max: 20, windowSec: 60 }
  });
  if (auth.errorResponse) return auth.errorResponse;

  const rawText = await request.text();
  let bodyObj: unknown = {};
  if (rawText.trim()) {
    try {
      bodyObj = JSON.parse(rawText);
    } catch {
      return NextResponse.json({ error: 'صيغة JSON غير صالحة' }, { status: 400 });
    }
  }

  const parsed = RecalcBodySchema.safeParse(bodyObj);
  if (!parsed.success) return zodErrorResponse(parsed.error);

  try {
    const db = createServiceSupabaseClient();
    const result = await recalculateLeagueStandings(db, parsed.data);
    await invalidateAllLeagueCaches(
      result.clubs.flatMap((c) => [`snap:club:${c.id}`, `snap:club:${c.slug}`]),
      ['league', 'clubs']
    );

    return NextResponse.json({
      clubs: result.clubs,
      mode: result.mode,
      finishedMatchesCount: result.finishedMatchesCount
    });
  } catch (err) {
    console.error('[clubs/recalculate]', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'تعذر إعادة حساب جدول الترتيب' }, { status: 500 });
  }
}
