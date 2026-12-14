import { createServiceSupabaseClient, hasServiceSupabaseEnv } from './supabase';

interface LiveMatchBroadcastPayload {
  matchId: string;
  slug: string;
  status: 'live' | 'upcoming' | 'finished' | 'postponed';
  homeScore: number;
  awayScore: number;
  currentMinute: string | null;
  scorers: string[];
  updatedAt: string;
}

/**
 * Sends a single lightweight Supabase Realtime Broadcast message when Admin updates a match.
 * Resolves immediately on error/timeout so API latency is never penalized.
 */
export async function broadcastLiveMatch(payload: LiveMatchBroadcastPayload): Promise<void> {
  if (!hasServiceSupabaseEnv()) return;
  const supabase = createServiceSupabaseClient();
  const channel = supabase.channel('foot7:live-matches');

  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = async () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      await supabase.removeChannel(channel).catch(() => {});
      resolve();
    };

    const timer = setTimeout(() => {
      void finish();
    }, 1500);

    channel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        await channel
          .send({
            type: 'broadcast',
            event: 'match_update',
            payload
          })
          .catch(() => {});
        await finish();
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        await finish();
      }
    });
  });
}
