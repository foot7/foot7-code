import { NextResponse } from 'next/server';
import { z } from 'zod';
import { dbErrorResponse, parseJsonBody, requireAdminOrResponse } from '@/lib/admin-guard';
import {
  addMinutesToTime,
  isLegacyMatchSchemaError,
  MATCH_SELECT,
  purgeMatchCaches,
  stripLegacyMatchFields
} from '@/lib/match-helpers';
import { broadcastLiveMatch } from '@/lib/realtime';
import { createServiceSupabaseClient } from '@/lib/supabase';

const BulkMatchSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('reschedule_round'),
    targetMatchDay: z.string().trim().min(1),
    newMatchDay: z.string().trim().min(1).optional(),
    matchDate: z.string().trim().nullable().optional(),
    startTime: z.string().trim().optional(),
    intervalMinutes: z.number().int().min(0).max(180).default(60),
    stadiumName: z.string().trim().optional(),
    refereeName: z.string().trim().nullable().optional(),
    includeFinished: z.boolean().default(false)
  }),
  z.object({
    action: z.literal('promote_round_home'),
    targetMatchDay: z.string().trim().min(1),
    hideOthers: z.boolean().default(true)
  })
]);

export async function POST(request: Request) {
  const auth = await requireAdminOrResponse({
    allowedRoles: ['super_admin', 'admin', 'match_operator']
  });
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = await parseJsonBody(request, BulkMatchSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const db = createServiceSupabaseClient();

  if (parsed.data.action === 'promote_round_home') {
    const { targetMatchDay, hideOthers } = parsed.data;
    if (hideOthers) {
      await db
        .from('matches')
        .update({ show_on_home: false, updated_at: new Date().toISOString() })
        .neq('status', 'live')
        .neq('match_day', targetMatchDay);
    }

    const { data, error } = await db
      .from('matches')
      .update({ show_on_home: true, updated_at: new Date().toISOString() })
      .eq('match_day', targetMatchDay)
      .select(MATCH_SELECT);

    if (error) return dbErrorResponse(error, 'تعذر تحديث عرض المباريات على الرئيسية');

    await purgeMatchCaches([targetMatchDay]);
    const refreshed = await db
      .from('matches')
      .select(MATCH_SELECT)
      .order('created_at', { ascending: false })
      .limit(300);

    return NextResponse.json({
      updatedCount: data?.length ?? 0,
      matches: refreshed.data ?? data ?? []
    });
  }

  const {
    targetMatchDay,
    newMatchDay,
    matchDate,
    startTime,
    intervalMinutes,
    stadiumName,
    refereeName,
    includeFinished
  } = parsed.data;

  let query = db
    .from('matches')
    .select(MATCH_SELECT)
    .eq('match_day', targetMatchDay)
    .order('created_at', { ascending: true });

  if (!includeFinished) {
    query = query.neq('status', 'finished');
  }

  const { data: targets, error: loadErr } = await query;
  if (loadErr) return dbErrorResponse(loadErr, 'تعذر تحميل المباريات المستهدفة');

  if (!targets || targets.length === 0) {
    return NextResponse.json(
      { error: 'لا توجد مباريات قابلة للتعديل في هذه الجولة' },
      { status: 400 }
    );
  }

  const nowIso = new Date().toISOString();
  let fallbackApplied = false;

  const results = await Promise.all(
    targets.map(async (m, idx) => {
      const patch: Record<string, unknown> = { updated_at: nowIso };
      if (newMatchDay) patch.match_day = newMatchDay;
      if (matchDate !== undefined) patch.match_date = matchDate || null;
      if (startTime) patch.kickoff_time = addMinutesToTime(startTime, idx * intervalMinutes);
      if (stadiumName) patch.stadium_name = stadiumName;
      if (refereeName !== undefined) patch.referee_name = refereeName || null;

      let res = await db
        .from('matches')
        .update(patch)
        .eq('id', m.id)
        .select(MATCH_SELECT)
        .single();

      if (isLegacyMatchSchemaError(res.error)) {
        fallbackApplied = true;
        res = await db
          .from('matches')
          .update(stripLegacyMatchFields(patch))
          .eq('id', m.id)
          .select(MATCH_SELECT)
          .single();
      }
      return res;
    })
  );

  const firstErr = results.find((r) => r.error)?.error;
  if (firstErr) return dbErrorResponse(firstErr, 'تعذر حفظ تحديثات المباريات');

  const updatedRows = results.map((r) => r.data).filter(Boolean);

  await purgeMatchCaches([targetMatchDay, newMatchDay ?? '']);
  if (updatedRows[0]) {
    await broadcastLiveMatch({
      matchId: updatedRows[0].id,
      slug: updatedRows[0].slug,
      status: updatedRows[0].status,
      homeScore: updatedRows[0].home_score,
      awayScore: updatedRows[0].away_score,
      currentMinute: updatedRows[0].current_minute,
      scorers: updatedRows[0].scorers ?? [],
      updatedAt: nowIso
    });
  }

  return NextResponse.json({
    updatedCount: updatedRows.length,
    matches: updatedRows,
    fallbackApplied
  });
}
