'use client';

import type { Player } from '@/lib/types';

export type PosFilter = 'الكل' | Player['position_ar'];

export const POSITION_TABS: PosFilter[] = ['الكل', 'هجوم', 'وسط', 'دفاع', 'حارس'];

export const POSITION_DEFAULTS: Record<Player['position_ar'], { code: string; title: string }> = {
  حارس: { code: 'GK', title: 'حارس مرمى' },
  دفاع: { code: 'CB', title: 'قلب دفاع' },
  وسط: { code: 'CM', title: 'لاعب وسط' },
  هجوم: { code: 'ST', title: 'مهاجم صريح' }
};

export const POS_CODE_PRESETS = ['GK', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'RW', 'LW', 'ST'];

export function positionBadgeStyle(pos: Player['position_ar']): string {
  switch (pos) {
    case 'حارس':
      return 'bg-amber-400/15 border-amber-400/35 text-amber-300';
    case 'دفاع':
      return 'bg-sky-400/15 border-sky-400/35 text-sky-300';
    case 'وسط':
      return 'bg-violet-400/15 border-violet-400/35 text-violet-300';
    case 'هجوم':
    default:
      return 'bg-[#94CB25]/15 border-[#94CB25]/40 text-[#94CB25]';
  }
}

/** Finds lowest available jersey number (1..99) inside a club. */
export function findNextAvailableShirt(
  players: Player[],
  clubId: string,
  excludePlayerId?: string
): number {
  const used = new Set(
    players
      .filter((p) => p.club_id === clubId && p.id !== excludePlayerId)
      .map((p) => p.shirt_number)
  );
  for (let num = 1; num <= 99; num++) {
    if (!used.has(num)) return num;
  }
  return 10;
}

export function PlayerAvatar({
  player,
  size = 'md'
}: {
  player: Pick<Player, 'name_ar' | 'portrait_url' | 'shirt_number' | 'pos_code'>;
  size?: 'sm' | 'md' | 'lg';
}) {
  const dims =
    size === 'lg'
      ? 'w-20 h-20 sm:w-24 sm:h-24 rounded-2xl'
      : size === 'sm'
      ? 'w-9 h-9 rounded-xl'
      : 'w-14 h-14 rounded-2xl';

  if (player.portrait_url) {
    return (
      <img
        src={player.portrait_url}
        alt={player.name_ar}
        className={`${dims} object-cover border border-[#94CB25]/40 bg-black shrink-0`}
      />
    );
  }

  const numCls = size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-xs' : 'text-base';
  return (
    <div
      className={`${dims} bg-gradient-to-br from-[#162016] to-black border border-white/15 flex flex-col items-center justify-center shrink-0`}
    >
      <span className={`${numCls} font-black text-[#94CB25] leading-none`}>
        {player.shirt_number}
      </span>
      {size !== 'sm' ? (
        <span className="text-[10px] font-bold text-[#a1a8b0] mt-1">{player.pos_code}</span>
      ) : null}
    </div>
  );
}
