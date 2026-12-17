'use client';

import {
  ArrowLeft,
  ArrowRight,
  Flame,
  MessageCircle,
  Minus,
  Pencil,
  Plus,
  Shield,
  Star,
  Trash2,
  UserCheck
} from 'lucide-react';
import { getRatingBadgeMeta } from '@/lib/player-rating';
import type { Player, PlayerVideoItem } from '@/lib/types';
import {
  buildWhatsAppUrl,
  PlayerAvatar,
  positionBadgeStyle,
  VerifiedShieldBadge
} from './PlayerShared';
import { PlayerPhotosPanel } from './PlayerPhotosPanel';
import { PlayerVideosPanel } from './PlayerVideosPanel';

interface PlayerProfileViewProps {
  player: Player;
  clubTitle: string;
  backLabel?: string;
  busy: boolean;
  notify?: (msg: string) => void;
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onToggleFeatured: () => void;
  onAdjustStat: (field: 'goals' | 'assists' | 'matches_played', delta: number) => void;
  onUpdatePhotos?: (photos: string[]) => Promise<void> | void;
  onUpdateVideos?: (videos: PlayerVideoItem[]) => Promise<void> | void;
  onOpenClub?: () => void;
}

export function PlayerProfileView({
  player,
  clubTitle,
  backLabel = 'العودة لقائمة اللاعبين',
  busy,
  notify,
  onBack,
  onEdit,
  onDelete,
  onToggleFeatured,
  onAdjustStat,
  onUpdatePhotos,
  onUpdateVideos,
  onOpenClub
}: PlayerProfileViewProps) {
  const rating = Math.min(10, Math.max(1, Number(player.match_rating ?? 6.0)));
  const ratingMeta = getRatingBadgeMeta(rating);
  const totalContributions = player.goals + player.assists;
  const contribPerMatch =
    player.matches_played > 0
      ? (totalContributions / player.matches_played).toFixed(2)
      : totalContributions.toFixed(1);

  const isFreeAgent = Boolean(player.is_free_agent || !player.club_id);
  const waUrl = isFreeAgent ? buildWhatsAppUrl(player.contact_phone, player.name_ar) : null;
  const infoItems = [
    { label: isFreeAgent ? 'الحالة' : 'النادي الحالي', value: clubTitle },
    { label: 'المركز', value: `${player.pos_title} (${player.pos_code})` },
    { label: 'رقم القميص', value: isFreeAgent ? 'حر (بدون نادٍ)' : `#${player.shirt_number}` },
    { label: 'القيمة السوقية', value: player.market_value || '5,000 ج.م' },
    { label: 'العمر', value: player.age || '—' },
    { label: 'الطول', value: player.height || '—' },
    { label: 'القدم المفضلة', value: player.preferred_foot || '—' },
    ...(player.contact_phone
      ? [{ label: isFreeAgent ? 'رقم الواتساب' : 'التواصل للتعاقد', value: player.contact_phone }]
      : []),
    {
      label: 'البلد والمحافظة',
      value: [player.city, player.country].filter(Boolean).join(' • ') || '—'
    }
  ];

  const statSteppers = [
    { field: 'matches_played' as const, label: 'المباريات', value: player.matches_played, accent: false },
    { field: 'goals' as const, label: 'الأهداف', value: player.goals, accent: true },
    { field: 'assists' as const, label: 'الأسيست', value: player.assists, accent: false }
  ];

  return (
    <section className="space-y-4">
      {/* Top Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-3.5 h-9 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-extrabold text-white transition cursor-pointer"
        >
          <ArrowRight className="w-4 h-4 text-[#94CB25]" />
          <span>{backLabel}</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onToggleFeatured}
            className={`inline-flex items-center gap-1.5 px-3 h-9 rounded-xl border text-xs font-extrabold transition cursor-pointer ${
              player.is_featured
                ? 'bg-amber-400/15 border-amber-400/40 text-amber-300'
                : 'bg-white/5 border-white/10 text-[#a1a8b0] hover:text-white'
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${player.is_featured ? 'fill-amber-300' : ''}`} />
            <span>{player.is_featured ? 'مميز في التطبيق' : 'تمييز'}</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={onEdit}
            className="inline-flex items-center gap-1.5 px-4 h-9 rounded-xl bg-[#94CB25] text-black text-xs font-black hover:brightness-110 transition cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>تعديل البيانات</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={onDelete}
            title="حذف اللاعب"
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-red-500/10 border border-red-500/25 text-red-400 hover:bg-red-500/20 transition cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Hero Profile Panel */}
      <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <PlayerAvatar player={player} size="lg" />
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-black text-white">{player.name_ar}</h2>
              <VerifiedShieldBadge size={20} />
              {!isFreeAgent ? (
                <span className="px-2 py-0.5 rounded-lg bg-black border border-white/15 text-xs font-black text-[#94CB25]">
                  #{player.shirt_number}
                </span>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {onOpenClub ? (
                <button
                  type="button"
                  onClick={onOpenClub}
                  className="inline-flex items-center gap-1 font-bold text-[#d1d5db] hover:text-[#94CB25] transition cursor-pointer"
                >
                  <Shield className="w-3.5 h-3.5 text-[#94CB25]" />
                  <span>{clubTitle}</span>
                  <ArrowLeft className="w-3 h-3" />
                </button>
              ) : (
                <span className="font-bold text-[#d1d5db]">{clubTitle}</span>
              )}
              <span className="text-white/25">•</span>
              <span
                className={`px-2 py-0.5 rounded-md border text-[11px] font-black ${positionBadgeStyle(
                  player.position_ar
                )}`}
              >
                {player.pos_code} • {player.pos_title}
              </span>
            </div>

            {player.is_featured ? (
              <div className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-300">
                <UserCheck className="w-3.5 h-3.5" />
                <span>معروض ضمن أبرز لاعبي الدوري</span>
              </div>
            ) : null}
          </div>
        </div>

        <div className="w-full sm:w-auto flex flex-wrap items-center gap-2.5 sm:gap-3">
          <div className="rounded-2xl bg-amber-500/10 border border-amber-400/25 px-4 py-2.5 text-center">
            <div className="text-[10px] font-bold text-[#a1a8b0]">القيمة السوقية</div>
            <div className="text-base font-black text-amber-300 mt-0.5">
              {player.market_value || '5,000 ج.م'}
            </div>
          </div>

          {isFreeAgent ? (
            waUrl ? (
              <a
                href={waUrl}
                target="_blank"
                rel="noreferrer"
                className="rounded-2xl bg-[#25D366] text-black px-4 py-2.5 inline-flex items-center justify-center gap-2 font-black text-xs hover:brightness-110 transition shadow-lg"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <div className="text-right">
                  <div className="leading-none">تواصل واتساب</div>
                  <div className="text-[10px] opacity-80 mt-0.5 tabular-nums" dir="ltr">
                    {player.contact_phone}
                  </div>
                </div>
              </a>
            ) : (
              <div className="rounded-2xl bg-[#94CB25]/10 border border-[#94CB25]/30 px-4 py-2.5 text-center">
                <div className="text-[11px] font-black text-[#94CB25]">متاح للتعاقد</div>
                <div className="text-[10px] font-bold text-[#a1a8b0] mt-0.5">بدون رقم واتساب</div>
              </div>
            )
          ) : null}

          <div className={`rounded-2xl border px-4 py-2.5 text-center ${ratingMeta.cls}`}>
            <div className="text-lg font-black tabular-nums leading-none">
              {rating.toFixed(1)}
              <span className="text-xs opacity-75"> / 10</span>
            </div>
            <div className="text-[10px] font-extrabold mt-1">{ratingMeta.label}</div>
          </div>
        </div>
      </div>

      {/* Stats & Quick Adjustment */}
      <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-black text-white">الأرقام والتقييم</h3>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#a1a8b0]">
            <Flame className="w-3.5 h-3.5 text-[#94CB25]" />
            <span>
              إجمالي المساهمات:{' '}
              <strong className="text-[#94CB25]">{totalContributions}</strong> ({contribPerMatch}{' '}
              / مباراة)
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {statSteppers.map((item) => (
            <div
              key={item.field}
              className="rounded-xl bg-black/70 border border-white/10 px-4 py-3 flex items-center justify-between"
            >
              <div>
                <div className="text-[11px] font-bold text-[#a1a8b0]">{item.label}</div>
                <div
                  className={`text-xl font-black tabular-nums mt-0.5 ${
                    item.accent ? 'text-[#94CB25]' : 'text-white'
                  }`}
                >
                  {item.value}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={busy || item.value <= 0}
                  onClick={() => onAdjustStat(item.field, -1)}
                  className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/15 disabled:opacity-30 flex items-center justify-center transition"
                  title={`إنقاص ${item.label}`}
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onAdjustStat(item.field, 1)}
                  className="w-8 h-8 rounded-lg bg-[#94CB25] text-black hover:brightness-110 disabled:opacity-50 flex items-center justify-center transition"
                  title={`زيادة ${item.label}`}
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-1.5">
          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#94CB25] transition-all"
              style={{ width: `${rating * 10}%` }}
            />
          </div>
          <div className="text-[11px] text-[#6c737c]">
            يُحدَّث التقييم تلقائياً بناءً على الأهداف والأسيست والمباريات والمركز.
          </div>
        </div>
      </div>

      {/* Info + Bio / Previous Clubs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-5 space-y-3">
          <h3 className="text-sm font-black text-white">معلومات اللاعب</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
            {infoItems.map((item) => (
              <div
                key={item.label}
                className="rounded-xl bg-black/60 border border-white/[0.07] px-3 py-2.5"
              >
                <div className="text-[10px] font-bold text-[#6c737c]">{item.label}</div>
                <div className="text-xs font-extrabold text-white mt-0.5 truncate">{item.value}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-5 space-y-4">
          <div className="space-y-1.5">
            <h3 className="text-sm font-black text-white">نبذة عن اللاعب</h3>
            <p className="text-xs text-[#a1a8b0] leading-relaxed">
              {player.bio?.trim() ? player.bio : 'لا توجد نبذة مضافة لهذا اللاعب حتى الآن.'}
            </p>
          </div>

          <div className="pt-3 border-t border-white/10 space-y-2">
            <h4 className="text-xs font-black text-white">
              الأندية السابقة ({player.previous_clubs?.length ?? 0})
            </h4>
            {!player.previous_clubs || player.previous_clubs.length === 0 ? (
              <p className="text-xs text-[#6c737c]">لا توجد أندية سابقة مسجلة.</p>
            ) : (
              <div className="space-y-1.5">
                {player.previous_clubs.map((prev, idx) => (
                  <div
                    key={`${prev.club}-${idx}`}
                    className="flex items-center justify-between rounded-xl bg-black/60 border border-white/[0.07] px-3 py-2 text-xs"
                  >
                    <span className="font-bold text-white">{prev.club}</span>
                    <span className="text-[#94CB25] font-bold">{prev.period}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Highlight Photos Gallery Section inside Player Profile */}
      <PlayerPhotosPanel
        photos={Array.isArray(player.gallery_urls) ? player.gallery_urls : []}
        onChange={async (nextPhotos) => {
          if (onUpdatePhotos) {
            await onUpdatePhotos(nextPhotos);
          }
        }}
        busy={busy}
        notify={notify ?? (() => {})}
      />

      {/* Highlight Videos Section inside Player Profile */}
      <PlayerVideosPanel
        videos={
          Array.isArray(player.videos) && player.videos.length > 0
            ? player.videos
            : player.video_url
            ? [
                {
                  id: 'v-main',
                  title: player.video_title || 'فيديو مهارات وأهداف',
                  url: player.video_url
                }
              ]
            : []
        }
        onChange={async (nextVideos) => {
          if (onUpdateVideos) {
            await onUpdateVideos(nextVideos);
          }
        }}
        busy={busy}
        notify={notify ?? (() => {})}
      />
    </section>
  );
}
