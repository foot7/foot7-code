import { NextResponse } from 'next/server';
import { z } from 'zod';
import { dbErrorResponse, parseJsonBody, requireAdminOrResponse } from '@/lib/admin-guard';
import {
  computePlayerRating10,
  ensureClubSquadCapacity,
  ensureFreeAgentPoolClubId,
  formatPlayerRow,
  isLegacyPlayerSchemaError,
  PLAYER_SELECT,
  purgePlayerCaches
} from '@/lib/player-helpers';
import { createServiceSupabaseClient } from '@/lib/supabase';

const BulkPlayersSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('transfer_club'),
    playerIds: z.array(z.string().uuid()).min(1),
    targetClubId: z.string().uuid()
  }),
  z.object({
    action: z.literal('release_to_market'),
    playerIds: z.array(z.string().uuid()).min(1)
  }),
  z.object({
    action: z.literal('increment_matches'),
    playerIds: z.array(z.string().uuid()).min(1),
    delta: z.number().int().min(-5).max(5).default(1)
  }),
  z.object({
    action: z.literal('set_featured'),
    playerIds: z.array(z.string().uuid()).min(1),
    featured: z.boolean()
  }),
  z.object({
    action: z.literal('recalculate_ratings'),
    playerIds: z.array(z.string().uuid()).optional()
  }),
  z.object({
    action: z.literal('delete_many'),
    playerIds: z.array(z.string().uuid()).min(1)
  })
]);

export async function POST(request: Request) {
  const auth = await requireAdminOrResponse({ allowedRoles: ['super_admin', 'admin', 'editor'] });
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = await parseJsonBody(request, BulkPlayersSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const db = createServiceSupabaseClient();
  const nowIso = new Date().toISOString();

  if (parsed.data.action === 'recalculate_ratings') {
    let query = db
      .from('players')
      .select('id, slug, club_id, goals, assists, matches_played, position_ar');
    if (parsed.data.playerIds && parsed.data.playerIds.length > 0) {
      query = query.in('id', parsed.data.playerIds);
    }
    const { data: rows, error: fetchErr } = await query;
    if (fetchErr) return dbErrorResponse(fetchErr);

    const results = await Promise.all(
      (rows ?? []).map((row) => {
        const rating10 = computePlayerRating10(row);
        return db
          .from('players')
          .update({
            match_rating: rating10,
            ovr_rating: Math.min(99, Math.max(40, Math.round(rating10 * 10))),
            updated_at: nowIso
          })
          .eq('id', row.id)
          .select(PLAYER_SELECT)
          .single();
      })
    );

    const firstErr = results.find((r) => r.error)?.error;
    if (firstErr) return dbErrorResponse(firstErr);

    const updated = results
      .map((r) => r.data)
      .filter(Boolean)
      .map((r) => formatPlayerRow(r as Record<string, unknown>));

    await purgePlayerCaches(
      (rows ?? []).map((r) => r.slug as string),
      (rows ?? []).map((r) => r.id as string),
      Array.from(new Set((rows ?? []).map((r) => String(r.club_id ?? '')).filter(Boolean)))
    );
    return NextResponse.json({ updatedCount: updated.length, players: updated });
  }

  const { playerIds } = parsed.data;
  const { data: existingRows, error: loadErr } = await db
    .from('players')
    .select('id, slug, club_id, goals, assists, matches_played, position_ar')
    .in('id', playerIds);

  if (loadErr) return dbErrorResponse(loadErr);
  const affectedSlugs = (existingRows ?? []).map((r) => r.slug as string).filter(Boolean);
  const affectedIds = (existingRows ?? []).map((r) => r.id as string).filter(Boolean);
  const affectedClubIds = Array.from(
    new Set((existingRows ?? []).map((r) => r.club_id as string).filter(Boolean))
  );

  if (parsed.data.action === 'delete_many') {
    const { error: delErr } = await db.from('players').delete().in('id', playerIds);
    if (delErr) return dbErrorResponse(delErr);
    await purgePlayerCaches(affectedSlugs, affectedIds, affectedClubIds);
    return NextResponse.json({ deletedCount: existingRows?.length ?? playerIds.length, playerIds });
  }

  if (parsed.data.action === 'transfer_club') {
    const { targetClubId } = parsed.data;
    const { data: targetClub } = await db
      .from('clubs')
      .select('id')
      .eq('id', targetClubId)
      .maybeSingle();
    if (!targetClub?.id) {
      return NextResponse.json({ error: 'النادي المستهدف غير موجود' }, { status: 404 });
    }

    const cap = await ensureClubSquadCapacity(db, targetClubId, playerIds);
    if (!cap.ok) {
      return NextResponse.json({ error: cap.message }, { status: 400 });
    }

    let { data, error } = await db
      .from('players')
      .update({ club_id: targetClubId, is_free_agent: false, updated_at: nowIso })
      .in('id', playerIds)
      .select(PLAYER_SELECT);
    if (error && isLegacyPlayerSchemaError(error.message)) {
      const retry = await db
        .from('players')
        .update({ club_id: targetClubId, updated_at: nowIso })
        .in('id', playerIds)
        .select(PLAYER_SELECT);
      data = retry.data;
      error = retry.error;
    }
    if (error) return dbErrorResponse(error);
    await purgePlayerCaches(affectedSlugs, affectedIds, [...affectedClubIds, targetClubId]);
    return NextResponse.json({
      updatedCount: data?.length ?? 0,
      players: (data ?? []).map((r) => formatPlayerRow(r as Record<string, unknown>))
    });
  }

  if (parsed.data.action === 'release_to_market') {
    let { data, error } = await db
      .from('players')
      .update({ club_id: null, is_free_agent: true, updated_at: nowIso })
      .in('id', playerIds)
      .select(PLAYER_SELECT);
    if (error && isLegacyPlayerSchemaError(error.message)) {
      const poolClubId = await ensureFreeAgentPoolClubId(db);
      const retry = await db
        .from('players')
        .update({ club_id: poolClubId, updated_at: nowIso })
        .in('id', playerIds)
        .select(PLAYER_SELECT);
      data = retry.data;
      error = retry.error;
    }
    if (error) return dbErrorResponse(error);
    await purgePlayerCaches(affectedSlugs, affectedIds, affectedClubIds);
    return NextResponse.json({
      updatedCount: data?.length ?? 0,
      players: (data ?? []).map((r) => formatPlayerRow(r as Record<string, unknown>))
    });
  }

  if (parsed.data.action === 'set_featured') {
    const { featured } = parsed.data;
    const { data, error } = await db
      .from('players')
      .update({ is_featured: featured, updated_at: nowIso })
      .in('id', playerIds)
      .select(PLAYER_SELECT);
    if (error) return dbErrorResponse(error);
    await purgePlayerCaches(affectedSlugs, affectedIds, affectedClubIds);
    return NextResponse.json({
      updatedCount: data?.length ?? 0,
      players: (data ?? []).map((r) => formatPlayerRow(r as Record<string, unknown>))
    });
  }

  const { delta } = parsed.data;
  const results = await Promise.all(
    (existingRows ?? []).map((row) => {
      const nextMatches = Math.max(0, Number(row.matches_played ?? 0) + delta);
      const nextRating = computePlayerRating10({
        goals: row.goals,
        assists: row.assists,
        matches_played: nextMatches,
        position_ar: row.position_ar
      });
      return db
        .from('players')
        .update({
          matches_played: nextMatches,
          match_rating: nextRating,
          ovr_rating: Math.min(99, Math.max(40, Math.round(nextRating * 10))),
          updated_at: nowIso
        })
        .eq('id', row.id)
        .select(PLAYER_SELECT)
        .single();
    })
  );

  const firstErr = results.find((r) => r.error)?.error;
  if (firstErr) return dbErrorResponse(firstErr);

  const updated = results
    .map((r) => r.data)
    .filter(Boolean)
    .map((r) => formatPlayerRow(r as Record<string, unknown>));

  await purgePlayerCaches(affectedSlugs, affectedIds, affectedClubIds);
  return NextResponse.json({ updatedCount: updated.length, players: updated });
}
