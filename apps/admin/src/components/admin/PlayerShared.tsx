'use client';

import type { ReactNode } from 'react';
import { Heart } from 'lucide-react';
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

export function buildWhatsAppUrl(phone: string | null | undefined, playerName: string): string | null {
  if (!phone) return null;
  const normalizedDigits = phone
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/\D/g, '')
    .replace(/^00/, '');
  if (!normalizedDigits) return null;
  let intl = normalizedDigits;
  if (intl.startsWith('0') && intl.length === 11) {
    intl = `2${intl}`;
  } else if (intl.startsWith('1') && intl.length === 10) {
    intl = `20${intl}`;
  }
  if (intl.length < 8) return null;
  const msg = `مرحباً ${playerName}، شاهدت ملفك في انتقالات دوري FOOT7 وأرغب في التواصل معك بخصوص التعاقد.`;
  return `https://wa.me/${intl}?text=${encodeURIComponent(msg)}`;
}

const PORTRAIT_KEY_MAP: Record<string, string> = {
  playerP1: '/assets/player-p1.jpg',
  playerP2: '/assets/player-p2.jpg',
  playerP3: '/assets/player-p3.jpg',
  playerP4: '/assets/player-p4.jpg',
  'assets/player-p1.jpg': '/assets/player-p1.jpg',
  'assets/player-p2.jpg': '/assets/player-p2.jpg',
  'assets/player-p3.jpg': '/assets/player-p3.jpg',
  'assets/player-p4.jpg': '/assets/player-p4.jpg'
};

export function resolveAdminPortraitUrl(
  portraitKey?: string | null,
  portraitUrl?: string | null
): string | null {
  const cleanUrl = portraitUrl?.trim();
  if (cleanUrl) {
    if (PORTRAIT_KEY_MAP[cleanUrl]) return PORTRAIT_KEY_MAP[cleanUrl];
    if (/^(https?:\/\/|\/|data:image\/)/i.test(cleanUrl)) return cleanUrl;
  }
  const cleanKey = portraitKey?.trim();
  if (cleanKey && PORTRAIT_KEY_MAP[cleanKey]) {
    return PORTRAIT_KEY_MAP[cleanKey];
  }
  return '/assets/player-p1.jpg';
}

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
      .filter((p) => p.club_id === clubId && !p.is_free_agent && p.id !== excludePlayerId)
      .map((p) => p.shirt_number)
  );
  for (let num = 1; num <= 99; num++) {
    if (!used.has(num)) return num;
  }
  return 10;
}

export function VerifiedShieldBadge({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className="shrink-0"
      aria-label="لاعب موثق"
    >
      <path
        d="M12 2L20 5.2V11.6C20 16.8 16.5 20.6 12 22C7.5 20.6 4 16.8 4 11.6V5.2L12 2Z"
        fill="#22C55E"
      />
      <polyline
        points="8.5 12.2 10.9 14.6 15.8 9.6"
        stroke="#FFFFFF"
        strokeWidth={2.3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PlayerAvatar({
  player,
  size = 'md'
}: {
  player: Pick<Player, 'name_ar' | 'portrait_key' | 'portrait_url' | 'shirt_number' | 'pos_code'>;
  size?: 'sm' | 'md' | 'lg';
}) {
  const dims =
    size === 'lg'
      ? 'w-20 h-20 sm:w-24 sm:h-24 rounded-full'
      : size === 'sm'
      ? 'w-10 h-10 rounded-xl'
      : 'w-14 h-14 rounded-2xl';

  const imgSrc = resolveAdminPortraitUrl(player.portrait_key, player.portrait_url);

  if (imgSrc) {
    return (
      <img
        src={imgSrc}
        alt={player.name_ar}
        className={`${dims} object-cover object-top border-2 border-[#94CB25]/60 bg-black shrink-0 shadow-[0_0_14px_rgba(148,203,37,0.2)]`}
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

interface AppPlayerProCardProps {
  player: Player;
  subtitle: string;
  onCardClick?: () => void;
  onToggleFeatured?: () => void;
  extraMeta?: ReactNode;
  actions?: ReactNode;
  expandedSlot?: ReactNode;
}

/**
 * Mobile-matched FOOT7 Pro Player Card:
 * Radial green spotlight + full-bleed portrait + verified green shield +
 * bordered position code capsule + lime price + circular green rating ring + neon glow bar.
 */
export function AppPlayerProCard({
  player,
  subtitle,
  onCardClick,
  onToggleFeatured,
  extraMeta,
  actions,
  expandedSlot
}: AppPlayerProCardProps) {
  const rating = Math.min(10, Math.max(1, Number(player.match_rating ?? 6.0)));
  const portraitSrc = resolveAdminPortraitUrl(player.portrait_key, player.portrait_url);
  const isFreeAgent = Boolean(player.is_free_agent || !player.club_id);

  return (
    <article className="group relative rounded-[20px] bg-gradient-to-b from-[#0b130e] via-[#080b09] to-[#050706] border border-white/[0.14] hover:border-[#94CB25]/60 transition-all duration-200 overflow-hidden flex flex-col shadow-[0_14px_34px_rgba(0,0,0,0.6)]">
      {/* Upper Portrait Stage */}
      <div
        onClick={onCardClick}
        className={`relative h-48 w-full overflow-hidden bg-[#060907] ${
          onCardClick ? 'cursor-pointer' : ''
        }`}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(148,203,37,0.22),transparent_68%)]"
        />
        {portraitSrc ? (
          <img
            src={portraitSrc}
            alt={player.name_ar}
            loading="lazy"
            className="relative z-[1] w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : null}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-20 z-[2] bg-gradient-to-t from-[#080b09] via-[#080b09]/55 to-transparent"
        />

        {/* Top Corner Featured Heart Indicator */}
        {onToggleFeatured ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFeatured();
            }}
            title={player.is_featured ? 'مميز في التطبيق' : 'تمييز اللاعب'}
            aria-label={player.is_featured ? 'إلغاء التمييز' : 'تمييز اللاعب'}
            className={`absolute top-2.5 left-2.5 z-[3] w-8 h-8 rounded-full border flex items-center justify-center backdrop-blur-sm transition cursor-pointer ${
              player.is_featured
                ? 'bg-[#94CB25]/20 border-[#94CB25]/60 text-[#94CB25]'
                : 'bg-black/45 border-white/20 text-white/75 hover:border-[#94CB25]/50 hover:text-[#94CB25]'
            }`}
          >
            <Heart
              className="w-4 h-4"
              fill={player.is_featured ? '#94CB25' : 'none'}
            />
          </button>
        ) : (
          <span className="absolute top-2.5 left-2.5 z-[3] w-8 h-8 rounded-full bg-black/40 border border-white/15 flex items-center justify-center text-[#94CB25]">
            <Heart
              className="w-3.5 h-3.5"
              fill={player.is_featured ? '#94CB25' : 'none'}
            />
          </span>
        )}
      </div>

      {/* App Card Body */}
      <div className="px-3.5 pb-3 pt-1 flex-1 flex flex-col gap-2.5">
        <div
          onClick={onCardClick}
          className={`space-y-2 ${onCardClick ? 'cursor-pointer' : ''}`}
        >
          {/* Row 1: Name + Verified Shield */}
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[15px] font-black text-white leading-tight truncate">
              {player.name_ar}
            </h3>
            <VerifiedShieldBadge size={18} />
          </div>

          {/* Row 2: City / Position Title + Position Code Capsule */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[#a1a8b0] truncate">{subtitle}</span>
            <span className="px-2.5 py-0.5 rounded-full border border-white/25 bg-black/50 text-[10px] font-black text-white tracking-wider shrink-0">
              {player.pos_code}
            </span>
          </div>

          {/* Row 3: Market Status / Price + Circular Green Rating Ring */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            {isFreeAgent ? (
              <div className="flex flex-col items-start min-w-0">
                <span className="text-[14px] font-black text-[#94CB25] tracking-tight truncate">
                  {player.market_value || '5,000 ج.م'}
                </span>
                <span className="text-[10px] font-extrabold text-[#4ade80] truncate">
                  متاح للتعاقد
                </span>
              </div>
            ) : (
              <span className="text-[15px] font-black text-[#94CB25] tracking-tight truncate">
                {player.market_value || '5,000 ج.م'}
              </span>
            )}
            <div
              className="w-9 h-9 rounded-full border-2 border-[#94CB25] bg-black/75 flex items-center justify-center text-xs font-black text-white tabular-nums shrink-0 shadow-[0_0_12px_rgba(148,203,37,0.28)]"
              title={`التقييم: ${rating.toFixed(1)} / 10`}
            >
              {rating.toFixed(1)}
            </div>
          </div>
        </div>

        {/* Stats / Contact Micro Bar */}
        <div className="rounded-xl bg-black/65 border border-white/[0.07] px-2.5 py-1.5 flex items-center justify-between gap-2 text-[10.5px] font-bold text-[#d1d5db] tabular-nums">
          <span>{player.matches_played} مباراة</span>
          <span className="text-[#94CB25]">{player.goals} هدف</span>
          <span>{player.assists} أسيست</span>
        </div>

        {extraMeta}

        {actions ? (
          <div className="pt-2 border-t border-white/[0.08] flex flex-wrap items-center gap-1.5 text-[11px]">
            {actions}
          </div>
        ) : null}

        {expandedSlot}
      </div>

      {/* Signature Neon Bottom Accent Bar */}
      <div className="h-[2.5px] w-3/5 mx-auto rounded-t-full bg-[#94CB25] shadow-[0_0_14px_rgba(148,203,37,0.95)]" />
    </article>
  );
}
