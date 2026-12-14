import { invalidateAllLeagueCaches } from './cache';
export { computePlayerRating10 } from './player-rating';

export const PLAYER_SELECT = '*, club:clubs(name_ar)';

export function formatPlayerRow(row: Record<string, unknown>) {
  const { club, ...rest } = row;
  const clubObj = club as { name_ar?: string } | null | undefined;
  return {
    ...rest,
    club_name: clubObj?.name_ar ?? ''
  };
}

export async function purgePlayerCaches(
  slugs: (string | undefined | null)[] = [],
  ids: (string | undefined | null)[] = [],
  clubIds: (string | undefined | null)[] = []
) {
  const keys: string[] = [];
  for (const s of slugs) {
    if (s) keys.push(`snap:player:${s}`);
  }
  for (const id of ids) {
    if (id) keys.push(`snap:player:${id}`);
  }
  for (const cid of clubIds) {
    if (cid) keys.push(`snap:club:${cid}`);
  }
  await invalidateAllLeagueCaches(keys, ['players', 'league', 'clubs', 'home']);
}
