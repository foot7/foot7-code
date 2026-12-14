'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  CalendarClock,
  CalendarCog,
  Check,
  Clock,
  Coffee,
  Eye,
  Flag,
  Pause,
  PauseCircle,
  Pencil,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Trophy,
  X
} from 'lucide-react';
import type { Club, LeagueStats, MatchRecord, Player } from '@/lib/types';
import { ConfirmModal } from './UiHelpers';
import type { MutateFn } from './shared';

export type MatchesSubPage = 'live_all' | 'schedule' | 'archive';

interface MatchesTabProps {
  subPage?: MatchesSubPage;
  matches: MatchRecord[];
  setMatches: React.Dispatch<React.SetStateAction<MatchRecord[]>>;
  clubs: Club[];
  setClubs?: React.Dispatch<React.SetStateAction<Club[]>>;
  players?: Player[];
  setPlayers?: React.Dispatch<React.SetStateAction<Player[]>>;
  stats?: LeagueStats;
  setStats?: React.Dispatch<React.SetStateAction<LeagueStats>>;
  clubNameById: Map<string, string>;
  busy: boolean;
  apiMutate: MutateFn;
  notify: (msg: string) => void;
  externalMatchTarget?: { matchId: string; ts: number } | null;
}

type MatchEventType = 'goal' | 'yellow' | 'red' | 'sub' | 'note';
type ClockPhase = 'pre' | 'h1' | 'ht' | 'h2' | 'ft';

interface MatchClockState {
  phase: ClockPhase;
  running: boolean;
  startedAtMs: number | null;
  accumulatedSec: number;
  lastSyncedMinute: string;
}

interface QuickActionTarget {
  matchId: string;
  team: 'home' | 'away' | 'none';
  type: MatchEventType;
  minuteOverride: string;
  assistPlayerId: string;
  customText: string;
  syncScore: boolean;
}

const CLOCK_STORAGE_KEY = 'foot7:match-clocks:v1';

const BASE_DAYS = ['اليوم', 'غدا', 'الخميس', 'الجمعة'];
const ROUND_PRESETS = [
  ...BASE_DAYS,
  ...Array.from({ length: 30 }, (_, i) => `الجولة ${i + 1}`)
];

const STATUS_FILTERS: { key: 'all' | MatchRecord['status']; label: string }[] = [
  { key: 'all', label: 'الكل' },
  { key: 'live', label: 'مباشر' },
  { key: 'upcoming', label: 'قادمة' },
  { key: 'postponed', label: 'مؤجلة' },
  { key: 'finished', label: 'انتهت' }
];

const EVENT_TYPE_META: Record<
  MatchEventType,
  { icon: string; label: string; badgeCls: string }
> = {
  goal: {
    icon: '⚽',
    label: 'هدف',
    badgeCls: 'bg-[#94CB25]/20 border-[#94CB25] text-[#94CB25]'
  },
  yellow: {
    icon: '🟨',
    label: 'إنذار',
    badgeCls: 'bg-amber-400/20 border-amber-400 text-amber-300'
  },
  red: {
    icon: '🟥',
    label: 'طرد',
    badgeCls: 'bg-red-500/20 border-red-400 text-red-300'
  },
  sub: {
    icon: '🔄',
    label: 'تبديل',
    badgeCls: 'bg-sky-400/20 border-sky-400 text-sky-300'
  },
  note: {
    icon: '📝',
    label: 'ملاحظة',
    badgeCls: 'bg-white/15 border-white/40 text-white'
  }
};

function readStoredClocks(): Record<string, MatchClockState> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(CLOCK_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, MatchClockState>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeStoredClocks(map: Record<string, MatchClockState>) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CLOCK_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Storage quota full/disabled safe no-op
  }
}

function inferInitialClockFromMatch(m: MatchRecord): MatchClockState {
  const halfDur = m.half_duration ?? 25;
  if (m.status === 'finished') {
    return {
      phase: 'ft',
      running: false,
      startedAtMs: null,
      accumulatedSec: halfDur * 2 * 60,
      lastSyncedMinute: m.current_minute ?? 'انتهت'
    };
  }
  if (m.status !== 'live') {
    return {
      phase: 'pre',
      running: false,
      startedAtMs: null,
      accumulatedSec: 0,
      lastSyncedMinute: ''
    };
  }
  const minStr = String(m.current_minute ?? '').trim();
  if (minStr === 'استراحة') {
    return {
      phase: 'ht',
      running: false,
      startedAtMs: null,
      accumulatedSec: halfDur * 60,
      lastSyncedMinute: 'استراحة'
    };
  }
  const parsedMin = Number.parseInt(minStr.replace(/[^\d]/g, ''), 10);
  if (Number.isFinite(parsedMin) && parsedMin > 0) {
    const isSecondHalf = parsedMin > halfDur;
    const elapsedSec = Math.max(0, (parsedMin - 1) * 60);
    return {
      phase: isSecondHalf ? 'h2' : 'h1',
      running: false,
      startedAtMs: null,
      accumulatedSec: elapsedSec,
      lastSyncedMinute: `${parsedMin}'`
    };
  }
  return {
    phase: 'h1',
    running: false,
    startedAtMs: null,
    accumulatedSec: 0,
    lastSyncedMinute: m.current_minute ?? "1'"
  };
}

function getElapsedSeconds(clock: MatchClockState, nowMs: number): number {
  if (!clock.running || !clock.startedAtMs) return clock.accumulatedSec;
  return Math.max(0, clock.accumulatedSec + Math.floor((nowMs - clock.startedAtMs) / 1000));
}

function formatClockStopwatch(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function computeMinuteLabelFromClock(
  clock: MatchClockState,
  elapsedSec: number,
  halfDuration: number
): string {
  if (clock.phase === 'ht') return 'استراحة';
  if (clock.phase === 'ft') return 'انتهت';
  if (clock.phase === 'pre') return "1'";

  const elapsedMin = Math.floor(elapsedSec / 60) + 1;
  if (clock.phase === 'h1') {
    if (elapsedMin > halfDuration) {
      return `${halfDuration}+${elapsedMin - halfDuration}'`;
    }
    return `${Math.max(1, elapsedMin)}'`;
  }
  // phase === 'h2'
  const fullTime = halfDuration * 2;
  if (elapsedMin > fullTime) {
    return `${fullTime}+${elapsedMin - fullTime}'`;
  }
  return `${Math.max(halfDuration + 1, elapsedMin)}'`;
}

function normalizeMinuteInput(raw: string): string {
  const converted = raw
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .trim();
  if (!converted) return '';
  return /^\d{1,3}(?:\+\d{1,2})?$/.test(converted) ? `${converted}'` : converted;
}

function formatEventChipClass(raw: string): string {
  const s = raw.trim();
  if (s.startsWith('🟨') || /إنذار|انذار|صفراء/.test(s)) {
    return 'bg-amber-400/10 border-amber-400/35 text-amber-200';
  }
  if (s.startsWith('🟥') || /طرد|حمراء/.test(s)) {
    return 'bg-red-500/10 border-red-500/35 text-red-200';
  }
  if (s.startsWith('🔄') || s.startsWith('🔁') || /تبديل/.test(s)) {
    return 'bg-sky-400/10 border-sky-400/35 text-sky-200';
  }
  if (s.startsWith('📝')) {
    return 'bg-white/5 border-white/15 text-[#d1d5db]';
  }
  return 'bg-[#94CB25]/10 border-[#94CB25]/30 text-white';
}

function extractSortMinute(raw: string): number {
  const m = raw.match(/(\d{1,3})(?:\+(\d{1,2}))?/);
  if (!m) return 999;
  const base = Number.parseInt(m[1], 10);
  const extra = m[2] ? Number.parseInt(m[2], 10) * 0.01 : 0;
  return base + extra;
}

function statusPillMeta(status: MatchRecord['status']): { label: string; cls: string } {
  switch (status) {
    case 'live':
      return { label: 'مباشر الآن', cls: 'bg-red-500 text-white' };
    case 'postponed':
      return {
        label: 'مؤجلة',
        cls: 'bg-amber-400/15 border border-amber-400/35 text-amber-300'
      };
    case 'finished':
      return {
        label: 'انتهت',
        cls: 'bg-[#94CB25]/15 border border-[#94CB25]/35 text-[#94CB25]'
      };
    case 'upcoming':
    default:
      return {
        label: 'قادمة',
        cls: 'bg-white/10 border border-white/15 text-[#d1d5db]'
      };
  }
}

function ClubAvatar({
  name,
  crestUrl,
  size = 'md'
}: {
  name: string;
  crestUrl?: string | null;
  size?: 'sm' | 'md';
}) {
  const dim = size === 'sm' ? 'w-8 h-8 rounded-xl' : 'w-12 h-12 rounded-2xl mx-auto';
  const iconDim = size === 'sm' ? 'w-4 h-4' : 'w-6 h-6';
  if (crestUrl) {
    return (
      <img
        src={crestUrl}
        alt={name}
        className={`${dim} object-cover border border-white/15 bg-black shrink-0`}
      />
    );
  }
  return (
    <div
      className={`${dim} bg-[#121612] border border-[#94CB25]/25 flex items-center justify-center text-[#94CB25] shrink-0`}
    >
      <Shield className={iconDim} />
    </div>
  );
}

export function MatchesTab({
  subPage = 'live_all',
  matches,
  setMatches,
  clubs,
  setClubs,
  players = [],
  setPlayers,
  stats,
  setStats,
  clubNameById,
  busy,
  apiMutate,
  notify,
  externalMatchTarget
}: MatchesTabProps) {
  const [dayFilter, setDayFilter] = useState<string>('الكل');
  const [statusFilter, setStatusFilter] = useState<'all' | MatchRecord['status']>('all');
  const [clubFilter, setClubFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(20);

  const [showCreate, setShowCreate] = useState(false);
  const [showGenerator, setShowGenerator] = useState(false);
  const [showBulkRound, setShowBulkRound] = useState(false);
  const [showClearUpcomingConfirm, setShowClearUpcomingConfirm] = useState(false);

  const [activeMatchId, setActiveMatchId] = useState<string | null>(null);
  const [editing, setEditing] = useState<MatchRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MatchRecord | null>(null);

  useEffect(() => {
    if (!externalMatchTarget) return;
    setActiveMatchId(externalMatchTarget.matchId);
  }, [externalMatchTarget]);

  useEffect(() => {
    if (subPage === 'schedule') {
      setActiveMatchId(null);
      setShowCreate(true);
      setShowGenerator(true);
      setShowBulkRound(false);
      setStatusFilter('all');
    } else if (subPage === 'archive') {
      setActiveMatchId(null);
      setShowCreate(false);
      setShowGenerator(false);
      setShowBulkRound(false);
      setStatusFilter('all');
    } else {
      setShowCreate(false);
      setShowGenerator(false);
      setShowBulkRound(false);
      setStatusFilter('all');
    }
  }, [subPage]);

  // Easy Live Stopwatch & Quick Action State
  const [clocks, setClocks] = useState<Record<string, MatchClockState>>({});
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [quickAction, setQuickAction] = useState<QuickActionTarget | null>(null);
  const [manualMinuteDrafts, setManualMinuteDrafts] = useState<Record<string, string>>({});
  const syncedMinuteCacheRef = useRef<Record<string, string>>({});

  // Fixture Generator Form State
  const [genDoubleRound, setGenDoubleRound] = useState(false);
  const [genClearUpcoming, setGenClearUpcoming] = useState(true);
  const [genTime, setGenTime] = useState('19:00');
  const [genIntervalMins, setGenIntervalMins] = useState(60);
  const [genHalfDuration, setGenHalfDuration] = useState(25);
  const [genStartDate, setGenStartDate] = useState('');
  const [genStadium, setGenStadium] = useState('ملعب FOOT7');
  const [genReferee, setGenReferee] = useState('');

  // Bulk Round Reschedule Form
  const [bulkTargetRound, setBulkTargetRound] = useState('');
  const [bulkNewLabel, setBulkNewLabel] = useState('');
  const [bulkDate, setBulkDate] = useState('');
  const [bulkStartTime, setBulkStartTime] = useState('19:00');
  const [bulkIntervalMins, setBulkIntervalMins] = useState(60);
  const [bulkStadium, setBulkStadium] = useState('');
  const [bulkReferee, setBulkReferee] = useState('');

  // Create Match Form State
  const [homeClubId, setHomeClubId] = useState(clubs[0]?.id ?? '');
  const [awayClubId, setAwayClubId] = useState(clubs[1]?.id ?? clubs[0]?.id ?? '');
  const [matchDay, setMatchDay] = useState<string>('اليوم');
  const [matchDate, setMatchDate] = useState('');
  const [kickoffTime, setKickoffTime] = useState('20:30');
  const [stadiumName, setStadiumName] = useState('ملعب FOOT7');
  const [refereeName, setRefereeName] = useState('');
  const [halfDuration, setHalfDuration] = useState(25);
  const [showOnHome, setShowOnHome] = useState(true);

  useEffect(() => {
    setVisibleLimit(20);
  }, [dayFilter, statusFilter, clubFilter, search]);

  // Hydrate persisted stopwatches on mount & merge any live matches
  useEffect(() => {
    const saved = readStoredClocks();
    setClocks((prev) => ({ ...saved, ...prev }));
  }, []);

  // Persist clock map whenever updated
  useEffect(() => {
    if (Object.keys(clocks).length > 0) {
      writeStoredClocks(clocks);
    }
  }, [clocks]);

  const anyClockRunning = useMemo(
    () => Object.values(clocks).some((c) => c.running),
    [clocks]
  );

  // Silent non-blocking minute sync to Postgres + Realtime Broadcast for Mobile fans
  const silentSyncMatchMinute = useCallback(
    async (matchId: string, minuteStr: string): Promise<boolean> => {
      try {
        const res = await fetch('/api/admin/matches', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: matchId,
            current_minute: minuteStr,
            autoRecalculate: false
          })
        });
        if (!res.ok) return false;
        const json = (await res.json().catch(() => null)) as { match?: MatchRecord } | null;
        if (json?.match) {
          setMatches((prev) =>
            prev.map((item) => (item.id === matchId ? { ...item, ...json.match } : item))
          );
        }
        return true;
      } catch {
        return false;
      }
    },
    [setMatches]
  );

  // 1-second tick driving all active match stopwatches smoothly without drift
  useEffect(() => {
    if (!anyClockRunning) return;
    const timer = setInterval(() => {
      const currentNow = Date.now();
      setNowMs(currentNow);
    }, 1000);
    return () => clearInterval(timer);
  }, [anyClockRunning]);

  // Automatically sync whole-minute rollovers to Mobile fans while stopwatch runs
  useEffect(() => {
    for (const m of matches) {
      if (m.status !== 'live') continue;
      const clock = clocks[m.id];
      if (!clock || !clock.running) continue;
      const halfDur = m.half_duration ?? 25;
      const elapsedSec = getElapsedSeconds(clock, nowMs);
      const nextMinute = computeMinuteLabelFromClock(clock, elapsedSec, halfDur);
      const lastKnown = syncedMinuteCacheRef.current[m.id] ?? clock.lastSyncedMinute;
      if (nextMinute !== lastKnown && nextMinute !== m.current_minute) {
        syncedMinuteCacheRef.current[m.id] = nextMinute;
        void silentSyncMatchMinute(m.id, nextMinute).then((ok) => {
          if (ok) {
            setClocks((prev) => {
              const current = prev[m.id];
              return current ? { ...prev, [m.id]: { ...current, lastSyncedMinute: nextMinute } } : prev;
            });
          } else if (syncedMinuteCacheRef.current[m.id] === nextMinute) {
            syncedMinuteCacheRef.current[m.id] = lastKnown;
          }
        });
      }
    }
  }, [nowMs, matches, clocks, silentSyncMatchMinute]);

  function getClockForMatch(m: MatchRecord): MatchClockState {
    return clocks[m.id] ?? inferInitialClockFromMatch(m);
  }

  function updateClock(matchId: string, nextClock: MatchClockState) {
    syncedMinuteCacheRef.current[matchId] = nextClock.lastSyncedMinute;
    setClocks((prev) => ({ ...prev, [matchId]: nextClock }));
  }

  async function patchMatch(m: MatchRecord, patch: Record<string, unknown>, customMsg?: string) {
    const out = await apiMutate<{
      match: MatchRecord;
      clubs?: Club[];
      standingsRecalculated?: boolean;
      fallbackApplied?: boolean;
    }>('/api/admin/matches', 'PATCH', {
      id: m.id,
      ...patch
    });
    if (out?.match) {
      setMatches((prev) => prev.map((item) => (item.id === m.id ? { ...item, ...out.match } : item)));
      if (out.clubs && setClubs) {
        setClubs(out.clubs);
      }
      if (out.fallbackApplied) {
        notify('تم التحديث (شغّل 005_match_management_pro.sql لتفعيل كافة الحقول)');
      } else {
        notify(
          customMsg ??
            (out.standingsRecalculated
              ? 'تم تحديث المباراة واحتساب جدول الترتيب تلقائياً'
              : 'تم التحديث + بث مباشر للموبايل')
        );
      }
    }
    return out?.match ?? null;
  }

  // ---- Stopwatch Actions ----
  async function startFirstHalf(m: MatchRecord) {
    const now = Date.now();
    setNowMs(now);
    const nextClock: MatchClockState = {
      phase: 'h1',
      running: true,
      startedAtMs: now,
      accumulatedSec: 0,
      lastSyncedMinute: "1'"
    };
    updateClock(m.id, nextClock);
    setActiveMatchId(m.id);
    setQuickAction(null);
    await patchMatch(m, { status: 'live', current_minute: "1'" }, 'انطلقت المباراة — العداد يعمل الآن');
  }

  function pauseClock(m: MatchRecord) {
    const current = getClockForMatch(m);
    const now = Date.now();
    setNowMs(now);
    const elapsedSec = getElapsedSeconds(current, now);
    updateClock(m.id, {
      ...current,
      running: false,
      startedAtMs: null,
      accumulatedSec: elapsedSec
    });
    notify('تم إيقاف العداد مؤقتاً');
  }

  async function resumeClock(m: MatchRecord) {
    const current = getClockForMatch(m);
    const now = Date.now();
    setNowMs(now);
    const halfDur = m.half_duration ?? 25;
    const targetPhase: ClockPhase =
      current.phase === 'pre' || current.phase === 'ht' || current.phase === 'ft'
        ? current.accumulatedSec >= halfDur * 60
          ? 'h2'
          : 'h1'
        : current.phase;
    const minStr = computeMinuteLabelFromClock(
      { ...current, phase: targetPhase },
      current.accumulatedSec,
      halfDur
    );
    updateClock(m.id, {
      phase: targetPhase,
      running: true,
      startedAtMs: now,
      accumulatedSec: current.accumulatedSec,
      lastSyncedMinute: minStr
    });
    if (m.status !== 'live' || m.current_minute !== minStr) {
      await patchMatch(m, { status: 'live', current_minute: minStr }, 'تم استئناف العداد المباشر');
    } else {
      notify('تم استئناف العداد');
    }
  }

  async function goToHalfTime(m: MatchRecord) {
    const halfDur = m.half_duration ?? 25;
    updateClock(m.id, {
      phase: 'ht',
      running: false,
      startedAtMs: null,
      accumulatedSec: halfDur * 60,
      lastSyncedMinute: 'استراحة'
    });
    await patchMatch(m, { status: 'live', current_minute: 'استراحة' }, 'استراحة بين الشوطين');
  }

  async function startSecondHalf(m: MatchRecord) {
    const halfDur = m.half_duration ?? 25;
    const startSec = halfDur * 60;
    const firstMin = `${halfDur + 1}'`;
    const now = Date.now();
    setNowMs(now);
    updateClock(m.id, {
      phase: 'h2',
      running: true,
      startedAtMs: now,
      accumulatedSec: startSec,
      lastSyncedMinute: firstMin
    });
    await patchMatch(m, { status: 'live', current_minute: firstMin }, `بدأ الشوط الثاني (${firstMin})`);
  }

  async function finishMatchClean(m: MatchRecord) {
    const halfDur = m.half_duration ?? 25;
    updateClock(m.id, {
      phase: 'ft',
      running: false,
      startedAtMs: null,
      accumulatedSec: halfDur * 2 * 60,
      lastSyncedMinute: 'انتهت'
    });
    if (quickAction?.matchId === m.id) setQuickAction(null);
    await patchMatch(
      m,
      { status: 'finished', current_minute: 'انتهت' },
      'انتهت المباراة وتم تحديث جدول الترتيب تلقائياً'
    );
  }

  async function resetAndSaveManualMinute(m: MatchRecord) {
    const raw = (manualMinuteDrafts[m.id] ?? '').trim();
    const formatted = normalizeMinuteInput(raw);
    const halfDur = m.half_duration ?? 25;
    const parsedNum = Number.parseInt(formatted.replace(/[^\d]/g, ''), 10);
    if (Number.isFinite(parsedNum) && parsedNum > 0) {
      const current = getClockForMatch(m);
      const now = Date.now();
      setNowMs(now);
      updateClock(m.id, {
        ...current,
        phase: parsedNum > halfDur ? 'h2' : 'h1',
        accumulatedSec: Math.max(0, (parsedNum - 1) * 60),
        startedAtMs: current.running ? now : null,
        lastSyncedMinute: formatted
      });
    }
    await patchMatch(m, { current_minute: formatted || null }, 'تم ضبط دقيقة المباراة');
  }

  // ---- Easy 2-Tap Event & Score Recording ----
  function openQuickPicker(m: MatchRecord, team: 'home' | 'away' | 'none', type: MatchEventType) {
    const clock = getClockForMatch(m);
    const halfDur = m.half_duration ?? 25;
    const currentMin =
      m.status === 'live'
        ? computeMinuteLabelFromClock(clock, getElapsedSeconds(clock, nowMs), halfDur)
        : m.current_minute ?? '';

    setQuickAction({
      matchId: m.id,
      team,
      type,
      minuteOverride: currentMin,
      assistPlayerId: '',
      customText: '',
      syncScore: type === 'goal'
    });
  }

  async function submitQuickEvent(m: MatchRecord, player?: Player | null) {
    if (!quickAction || quickAction.matchId !== m.id) return;
    const homeName = m.home_club?.name_ar ?? clubNameById.get(m.home_club_id) ?? 'المستضيف';
    const awayName = m.away_club?.name_ar ?? clubNameById.get(m.away_club_id) ?? 'الضيف';
    const meta = EVENT_TYPE_META[quickAction.type];

    const minuteFormatted = normalizeMinuteInput(quickAction.minuteOverride);
    const assistPlayer =
      quickAction.type === 'goal' &&
      quickAction.assistPlayerId &&
      quickAction.assistPlayerId !== player?.id
        ? players.find((p) => p.id === quickAction.assistPlayerId)
        : undefined;

    const actorName = player?.name_ar || quickAction.customText.trim();
    const teamLabel =
      quickAction.team === 'home' ? homeName : quickAction.team === 'away' ? awayName : '';

    const head = minuteFormatted ? `${meta.icon} ${minuteFormatted}` : meta.icon;
    const assistPart = assistPlayer ? ` (صناعة: ${assistPlayer.name_ar})` : '';
    const desc = actorName ? `${meta.label} — ${actorName}${assistPart}` : meta.label;
    const clubTag = teamLabel ? ` (${teamLabel})` : '';
    const formattedEvent = `${head} • ${desc}${clubTag}`;

    const nextEvents = [...(m.scorers ?? []), formattedEvent].sort(
      (a, b) => extractSortMinute(a) - extractSortMinute(b)
    );

    const patchPayload: Record<string, unknown> = { scorers: nextEvents };
    if (quickAction.type === 'goal' && quickAction.syncScore) {
      if (quickAction.team === 'home') patchPayload.home_score = m.home_score + 1;
      else if (quickAction.team === 'away') patchPayload.away_score = m.away_score + 1;
    }

    const saved = await patchMatch(
      m,
      patchPayload,
      quickAction.type === 'goal' && quickAction.syncScore && quickAction.team !== 'none'
        ? `⚽ هدف ${teamLabel}! تم تحديث النتيجة والموبايل`
        : `تم تسجيل ${meta.label} بنجاح`
    );

    if (saved) {
      if (quickAction.type === 'goal' && setPlayers) {
        if (player) {
          const pOut = await apiMutate<{ player: Player }>('/api/admin/players', 'PATCH', {
            id: player.id,
            goals: player.goals + 1
          });
          if (pOut?.player) {
            setPlayers((prev) =>
              prev.map((item) => (item.id === player.id ? { ...item, ...pOut.player } : item))
            );
          }
        }
        if (assistPlayer) {
          const aOut = await apiMutate<{ player: Player }>('/api/admin/players', 'PATCH', {
            id: assistPlayer.id,
            assists: assistPlayer.assists + 1
          });
          if (aOut?.player) {
            setPlayers((prev) =>
              prev.map((item) =>
                item.id === assistPlayer.id ? { ...item, ...aOut.player } : item
              )
            );
          }
        }
      }

      if (
        stats &&
        setStats &&
        (quickAction.type === 'goal' ||
          quickAction.type === 'yellow' ||
          quickAction.type === 'red')
      ) {
        const nextStats: LeagueStats = {
          ...stats,
          total_goals: stats.total_goals + (quickAction.type === 'goal' ? 1 : 0),
          yellow_cards: stats.yellow_cards + (quickAction.type === 'yellow' ? 1 : 0),
          red_cards: stats.red_cards + (quickAction.type === 'red' ? 1 : 0)
        };
        const sOut = await apiMutate<{ stats: LeagueStats }>('/api/admin/stats', 'PATCH', {
          total_goals: nextStats.total_goals,
          avg_goals: nextStats.avg_goals,
          clean_sheets: nextStats.clean_sheets,
          yellow_cards: nextStats.yellow_cards,
          red_cards: nextStats.red_cards
        });
        if (sOut?.stats) setStats(sOut.stats);
      }
      setQuickAction(null);
    }
  }

  // ---- Queries, Filtering & Bulk Actions ----
  const roundCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of matches) {
      if (!m.match_day) continue;
      map.set(m.match_day, (map.get(m.match_day) ?? 0) + 1);
    }
    return map;
  }, [matches]);

  const dayOptions = useMemo(() => {
    const extra = Array.from(roundCounts.keys()).filter((d) => !BASE_DAYS.includes(d));
    extra.sort((a, b) => {
      const na = Number.parseInt(a.replace(/[^\d]/g, ''), 10);
      const nb = Number.parseInt(b.replace(/[^\d]/g, ''), 10);
      if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na - nb;
      return a.localeCompare(b, 'ar');
    });
    const presentBase = BASE_DAYS.filter((d) => roundCounts.has(d));
    return ['الكل', ...presentBase, ...extra];
  }, [roundCounts]);

  const counts = useMemo(() => {
    let live = 0;
    let upcoming = 0;
    let postponed = 0;
    let finished = 0;
    for (const m of matches) {
      if (m.status === 'live') live++;
      else if (m.status === 'upcoming') upcoming++;
      else if (m.status === 'postponed') postponed++;
      else finished++;
    }
    return { live, upcoming, postponed, finished };
  }, [matches]);

  const activeMatch = useMemo(
    () => (activeMatchId ? matches.find((m) => m.id === activeMatchId) ?? null : null),
    [matches, activeMatchId]
  );

  function openMatchRoom(matchId: string) {
    setActiveMatchId(matchId);
    setQuickAction(null);
  }

  const liveMatches = useMemo(() => matches.filter((m) => m.status === 'live'), [matches]);

  const filteredMatches = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = matches.filter((m) => {
      if (subPage === 'archive' && m.status !== 'finished' && m.status !== 'postponed') {
        return false;
      }
      const okDay = dayFilter === 'الكل' || m.match_day === dayFilter;
      const okStatus = statusFilter === 'all' || m.status === statusFilter;
      const okClub =
        clubFilter === 'all' || m.home_club_id === clubFilter || m.away_club_id === clubFilter;
      const hName = (m.home_club?.name_ar ?? clubNameById.get(m.home_club_id) ?? '').toLowerCase();
      const aName = (m.away_club?.name_ar ?? clubNameById.get(m.away_club_id) ?? '').toLowerCase();
      const okSearch =
        !q ||
        hName.includes(q) ||
        aName.includes(q) ||
        (m.stadium_name ?? '').toLowerCase().includes(q) ||
        (m.referee_name ?? '').toLowerCase().includes(q) ||
        m.match_day.toLowerCase().includes(q);
      return okDay && okStatus && okClub && okSearch;
    });

    const weight = (s: MatchRecord['status']) =>
      s === 'live' ? 0 : s === 'upcoming' ? 1 : s === 'postponed' ? 2 : 3;

    return [...list].sort((a, b) => {
      const wDiff = weight(a.status) - weight(b.status);
      if (wDiff !== 0) return wDiff;
      return (a.round_number ?? 1) - (b.round_number ?? 1);
    });
  }, [subPage, matches, dayFilter, statusFilter, clubFilter, search, clubNameById]);

  const displayedMatches = filteredMatches.slice(0, visibleLimit);

  const playersByClub = useMemo(() => {
    const map = new Map<string, Player[]>();
    for (const p of players) {
      if (!p.club_id || p.is_free_agent) continue;
      const list = map.get(p.club_id) ?? [];
      list.push(p);
      map.set(p.club_id, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.shirt_number - b.shirt_number);
    }
    return map;
  }, [players]);

  const activeLeagueClubs = clubs.filter((c) => c.is_active !== false);
  const effectiveHomeId = clubs.some((c) => c.id === homeClubId)
    ? homeClubId
    : (activeLeagueClubs[0]?.id ?? clubs[0]?.id ?? '');
  const effectiveAwayId = clubs.some((c) => c.id === awayClubId)
    ? awayClubId
    : (activeLeagueClubs[1]?.id ?? clubs[1]?.id ?? clubs[0]?.id ?? '');

  async function handleRecalculateFromMatches() {
    const out = await apiMutate<{ clubs: Club[]; finishedMatchesCount: number }>(
      '/api/admin/clubs/recalculate',
      'POST',
      { mode: 'from_matches' }
    );
    if (out?.clubs) {
      if (setClubs) setClubs(out.clubs);
      notify(`تمت مزامنة الترتيب من ${out.finishedMatchesCount} مباراة منتهية وتحديث الموبايل`);
    }
  }

  async function handleCreateMatch(e: React.FormEvent) {
    e.preventDefault();
    if (!effectiveHomeId || !effectiveAwayId || effectiveHomeId === effectiveAwayId) {
      notify('يرجى اختيار ناديين مختلفين للمباراة');
      return;
    }
    const out = await apiMutate<{
      match: MatchRecord;
      clubs?: Club[];
    }>('/api/admin/matches', 'POST', {
      slug: `match-${Date.now()}`,
      home_club_id: effectiveHomeId,
      away_club_id: effectiveAwayId,
      match_day: matchDay,
      match_date: matchDate.trim() || null,
      status: 'upcoming',
      kickoff_time: kickoffTime.trim() || '20:00',
      stadium_name: stadiumName.trim() || 'ملعب FOOT7',
      referee_name: refereeName.trim() || null,
      half_duration: halfDuration,
      show_on_home: showOnHome
    });
    if (out?.match) {
      setMatches((prev) => [out.match, ...prev]);
      if (out.clubs && setClubs) setClubs(out.clubs);
      setShowCreate(false);
      notify('تمت جدولة المباراة بنجاح وتحديث الكاش');
    }
  }

  async function confirmClearUpcomingMatches() {
    const out = await apiMutate<{ deletedCount: number }>(
      '/api/admin/matches?clearUpcoming=true',
      'DELETE'
    );
    if (out) {
      setMatches((prev) => prev.filter((m) => m.status !== 'upcoming' && m.status !== 'postponed'));
      setShowClearUpcomingConfirm(false);
      notify(`تم مسح ${out.deletedCount ?? 0} مباراة غير ملعوبة وتفريغ الكاش`);
    }
  }

  async function confirmDeleteMatch() {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    const out = await apiMutate<{
      deleted: boolean;
      clubs?: Club[];
      standingsRecalculated?: boolean;
    }>(`/api/admin/matches?id=${id}`, 'DELETE');
    if (out?.deleted) {
      setMatches((prev) => prev.filter((m) => m.id !== id));
      if (activeMatchId === id) setActiveMatchId(null);
      if (out.clubs && setClubs) setClubs(out.clubs);
      setDeleteTarget(null);
      notify(
        out.standingsRecalculated
          ? 'تم حذف المباراة وإعادة احتساب الترتيب وتفريغ الكاش'
          : 'تم حذف المباراة وتحديث الكاش'
      );
    }
  }

  async function handleGenerateFixtures(e: React.FormEvent) {
    e.preventDefault();
    const out = await apiMutate<{
      createdCount: number;
      roundsCount: number;
      matches: MatchRecord[];
      fallbackApplied?: boolean;
    }>('/api/admin/matches/generate', 'POST', {
      doubleRound: genDoubleRound,
      clearExistingUpcoming: genClearUpcoming,
      defaultTime: genTime.trim() || '19:00',
      intervalMinutes: genIntervalMins,
      halfDuration: genHalfDuration,
      startDate: genStartDate.trim() || undefined,
      defaultStadium: genStadium.trim() || 'ملعب FOOT7',
      defaultReferee: genReferee.trim() || undefined
    });
    if (out) {
      setMatches((prev) => {
        const remaining = genClearUpcoming
          ? prev.filter((m) => m.status !== 'upcoming' && m.status !== 'postponed')
          : prev;
        return [...out.matches, ...remaining];
      });
      setShowGenerator(false);
      notify(
        out.fallbackApplied
          ? `تم توليد ${out.createdCount} مباراة (${out.roundsCount} جولات). شغّل الترحيلات 004 و005.`
          : `تم توليد ${out.createdCount} مباراة عبر ${out.roundsCount} جولات وتحديث الكاش`
      );
    }
  }

  async function handleBulkReschedule(e: React.FormEvent) {
    e.preventDefault();
    const target = bulkTargetRound || (dayFilter !== 'الكل' ? dayFilter : dayOptions[1] ?? '');
    if (!target) {
      notify('اختر الجولة المطلوب تعديلها');
      return;
    }
    const out = await apiMutate<{ updatedCount: number; matches: MatchRecord[] }>(
      '/api/admin/matches/bulk',
      'POST',
      {
        action: 'reschedule_round',
        targetMatchDay: target,
        newMatchDay: bulkNewLabel.trim() || undefined,
        matchDate: bulkDate.trim() ? bulkDate.trim() : undefined,
        startTime: bulkStartTime.trim() || undefined,
        intervalMinutes: bulkIntervalMins,
        stadiumName: bulkStadium.trim() || undefined,
        refereeName: bulkReferee.trim() ? bulkReferee.trim() : undefined
      }
    );
    if (out?.matches) {
      const updatedMap = new Map(out.matches.map((m) => [m.id, m]));
      setMatches((prev) => prev.map((m) => updatedMap.get(m.id) ?? m));
      setShowBulkRound(false);
      if (bulkNewLabel.trim() && dayFilter === target) {
        setDayFilter(bulkNewLabel.trim());
      }
      notify(`تمت إعادة جدولة ${out.updatedCount} مباراة في ${target}`);
    }
  }

  async function handlePromoteRoundToHome(roundLabel: string) {
    const out = await apiMutate<{ updatedCount: number; matches: MatchRecord[] }>(
      '/api/admin/matches/bulk',
      'POST',
      {
        action: 'promote_round_home',
        targetMatchDay: roundLabel,
        hideOthers: true
      }
    );
    if (out?.matches) {
      setMatches(out.matches);
      notify(`تم تثبيت ${roundLabel} في شريط الرئيسية بالموبايل`);
    }
  }

  async function handleSaveEditModal(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const saved = await patchMatch(
      editing,
      {
        match_day: editing.match_day,
        match_date: editing.match_date || null,
        status: editing.status,
        kickoff_time: editing.kickoff_time,
        stadium_name: editing.stadium_name,
        referee_name: editing.referee_name || null,
        half_duration: editing.half_duration ?? 25,
        mvp_player_id: editing.mvp_player_id || null,
        mvp_player_name: editing.mvp_player_name || null,
        match_notes: editing.match_notes || null,
        current_minute: editing.current_minute,
        home_score: editing.home_score,
        away_score: editing.away_score,
        show_on_home: editing.show_on_home
      },
      'تم حفظ تفاصيل المباراة وتحديث الكاش'
    );
    if (saved) setEditing(null);
  }

  function renderMatchLiveRoom(m: MatchRecord) {
    const isLive = m.status === 'live';
    const homeName = m.home_club?.name_ar ?? clubNameById.get(m.home_club_id) ?? 'المستضيف';
    const awayName = m.away_club?.name_ar ?? clubNameById.get(m.away_club_id) ?? 'الضيف';
    const halfDur = m.half_duration ?? 25;
    const clock = getClockForMatch(m);
    const elapsedSec = getElapsedSeconds(clock, nowMs);
    const stopwatchText = formatClockStopwatch(elapsedSec);
    const liveMinText = computeMinuteLabelFromClock(clock, elapsedSec, halfDur);

    const isPickerOpenForThis = quickAction?.matchId === m.id;
    const activeTeamSquad = isPickerOpenForThis
      ? quickAction.team === 'home'
        ? (playersByClub.get(m.home_club_id) ?? [])
        : quickAction.team === 'away'
        ? (playersByClub.get(m.away_club_id) ?? [])
        : []
      : [];
    const activeTeamName = isPickerOpenForThis
      ? quickAction.team === 'home'
        ? homeName
        : quickAction.team === 'away'
        ? awayName
        : 'عام'
      : '';

    return (
      <div
        key={`deck-${m.id}`}
        className={`rounded-2xl p-4 sm:p-5 space-y-4 border transition ${
          isLive
            ? 'bg-gradient-to-b from-red-950/25 via-[#0b0d0b] to-[#0b0d0b] border-red-500/45 shadow-lg shadow-red-950/15'
            : 'bg-[#0b0d0b] border-[#94CB25]/45'
        }`}
      >
        {/* Top Meta & Status Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {isLive ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-500 text-white font-black text-[11px]">
                <span className="w-2 h-2 rounded-full bg-white animate-ping" />
                <span>LIVE • مباشر</span>
              </span>
            ) : (
              <span
                className={`px-2.5 py-1 rounded-full text-[11px] font-black ${
                  statusPillMeta(m.status).cls
                }`}
              >
                {statusPillMeta(m.status).label}
              </span>
            )}

            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/5 font-bold text-[#a1a8b0]">
              <CalendarClock className="w-3.5 h-3.5 text-[#94CB25]" />
              <span>
                {m.match_day}
                {m.match_date ? ` (${m.match_date})` : ''} • {m.stadium_name} • {m.kickoff_time}
              </span>
            </span>

            {m.referee_name ? (
              <span className="px-2.5 py-1 rounded-full bg-white/5 text-[#d1d5db] font-bold">
                الحكم: {m.referee_name}
              </span>
            ) : null}

            <button
              type="button"
              disabled={busy}
              onClick={() =>
                patchMatch(m, { show_on_home: !m.show_on_home }, 'تم تحديث العرض في الرئيسية')
              }
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                m.show_on_home
                  ? 'border-[#94CB25]/40 bg-[#94CB25]/10 text-[#94CB25]'
                  : 'border-white/10 text-[#6c737c]'
              }`}
            >
              {m.show_on_home ? 'بالرئيسية ✓' : 'مخفية'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => patchMatch(m, { home_score: 0, away_score: 0 }, 'تم تصفير النتيجة')}
              title="تصفير النتيجة"
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[#a1a8b0]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setEditing(m)}
              title="تعديل تفاصيل المباراة والحكم ونجم المباراة"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold"
            >
              <Pencil className="w-3 h-3" />
              <span>التفاصيل / MVP</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setQuickAction(null);
                setActiveMatchId(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-black cursor-pointer transition"
            >
              <ArrowRight className="w-3.5 h-3.5 text-[#94CB25]" />
              <span>العودة للمباريات</span>
            </button>
          </div>
        </div>

        {/* Center Auto-Counting Stopwatch + Match Flow Action Bar */}
        <div className="rounded-2xl bg-black/80 border border-white/10 p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`px-3.5 py-2 rounded-xl border font-mono text-2xl sm:text-3xl font-black tracking-wider tabular-nums flex items-center gap-2 ${
                clock.running
                  ? 'bg-[#94CB25]/12 border-[#94CB25]/50 text-[#94CB25]'
                  : clock.phase === 'ht'
                  ? 'bg-amber-400/12 border-amber-400/40 text-amber-300'
                  : 'bg-white/5 border-white/15 text-white'
              }`}
            >
              {clock.running ? (
                <span className="w-2.5 h-2.5 rounded-full bg-[#94CB25] animate-pulse" />
              ) : null}
              <span>{stopwatchText}</span>
            </div>

            <div className="space-y-0.5">
              <div className="text-xs font-black text-white flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#94CB25]" />
                <span>
                  {clock.phase === 'pre'
                    ? 'جاهزة للانطلاق'
                    : clock.phase === 'h1'
                    ? `الشوط الأول • الدقيقة ${liveMinText}`
                    : clock.phase === 'ht'
                    ? 'استراحة بين الشوطين'
                    : clock.phase === 'h2'
                    ? `الشوط الثاني • الدقيقة ${liveMinText}`
                    : 'نهاية المباراة'}
                </span>
              </div>
              <div className="text-[11px] text-[#a1a8b0]">
                {clock.running
                  ? 'العداد يعد تلقائياً ويتزامن مع الموبايل كل دقيقة'
                  : `نظام سباعي: ${halfDur} دقيقة للشوط الواحد`}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {clock.phase === 'pre' || m.status === 'upcoming' || m.status === 'postponed' ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void startFirstHalf(m)}
                className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl bg-[#94CB25] hover:brightness-110 text-black font-black shadow-md shadow-[#94CB25]/20 transition"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>ابدأ الشوط الأول (00:00)</span>
              </button>
            ) : null}

            {clock.phase === 'h1' || clock.phase === 'h2' ? (
              <>
                {clock.running ? (
                  <button
                    type="button"
                    onClick={() => pauseClock(m)}
                    className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xl bg-amber-400/15 border border-amber-400/40 text-amber-300 font-black"
                  >
                    <Pause className="w-3.5 h-3.5" />
                    <span>إيقاف مؤقت</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void resumeClock(m)}
                    className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xl bg-[#94CB25] text-black font-black"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>استئناف العداد</span>
                  </button>
                )}
              </>
            ) : null}

            {clock.phase === 'h1' ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void goToHalfTime(m)}
                className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xl bg-white/10 hover:bg-amber-400/20 hover:text-amber-300 font-bold transition"
              >
                <Coffee className="w-3.5 h-3.5" />
                <span>استراحة ش١</span>
              </button>
            ) : null}

            {clock.phase === 'ht' ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void startSecondHalf(m)}
                className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl bg-[#94CB25] hover:brightness-110 text-black font-black"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>ابدأ الشوط الثاني ({halfDur}:00)</span>
              </button>
            ) : null}

            {m.status === 'live' ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void finishMatchClean(m)}
                className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xl bg-red-500/15 hover:bg-red-500 border border-red-500/35 text-red-300 hover:text-white font-black transition"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>إنهاء المباراة</span>
              </button>
            ) : null}
          </div>
        </div>

        {/* Side-by-Side Team Scoreboard & Easy 1-Click Action Buttons */}
        <div className="grid grid-cols-1 md:grid-cols-11 items-center gap-3 rounded-2xl bg-black/75 border border-white/10 p-4">
          {/* Home Team Side */}
          <div className="md:col-span-4 text-center space-y-2.5">
            <ClubAvatar name={homeName} crestUrl={m.home_club?.crest_url} />
            <div className="font-black text-sm truncate">{homeName}</div>
            <div className="flex flex-wrap justify-center gap-1.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => openQuickPicker(m, 'home', 'goal')}
                className="px-3.5 py-2 rounded-xl bg-[#94CB25] hover:brightness-110 text-black text-xs font-black transition"
              >
                ⚽ + هدف
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => openQuickPicker(m, 'home', 'yellow')}
                className="px-2.5 py-2 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/30 text-amber-300 text-xs font-bold"
                title="تسجيل إنذار للاعب"
              >
                🟨 إنذار
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => openQuickPicker(m, 'home', 'red')}
                className="px-2.5 py-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-300 text-xs font-bold"
                title="تسجيل طرد للاعب"
              >
                🟥 طرد
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => openQuickPicker(m, 'home', 'sub')}
                className="px-2.5 py-2 rounded-xl bg-sky-400/15 hover:bg-sky-400/25 border border-sky-400/30 text-sky-300 text-xs font-bold"
                title="تبديل لاعب"
              >
                🔄 تبديل
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => patchMatch(m, { home_score: Math.max(0, m.home_score - 1) })}
                className="px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-[#a1a8b0]"
                title="إنقاص هدف"
              >
                -1
              </button>
            </div>
          </div>

          {/* Center Score & Manual Minute Override */}
          <div className="md:col-span-3 text-center space-y-2 py-2">
            <div className="inline-flex items-center justify-center gap-3 px-6 py-2.5 rounded-2xl bg-[#0d110d] border border-white/15 text-4xl font-black tracking-wider tabular-nums">
              <span>{m.home_score}</span>
              <span className="text-[#94CB25]">:</span>
              <span>{m.away_score}</span>
            </div>

            <div className="flex items-center justify-center gap-1.5">
              <input
                value={manualMinuteDrafts[m.id] ?? m.current_minute ?? liveMinText}
                onChange={(e) =>
                  setManualMinuteDrafts((prev) => ({ ...prev, [m.id]: e.target.value }))
                }
                placeholder="الدقيقة"
                className="w-20 h-7 rounded-lg bg-black border border-white/15 px-2 text-center text-[11px] text-[#94CB25] font-bold"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => void resetAndSaveManualMinute(m)}
                className="px-2.5 h-7 rounded-lg bg-white/10 hover:bg-[#94CB25] hover:text-black text-[10px] font-black transition"
              >
                تعديل الدقيقه
              </button>
            </div>
          </div>

          {/* Away Team Side */}
          <div className="md:col-span-4 text-center space-y-2.5">
            <ClubAvatar name={awayName} crestUrl={m.away_club?.crest_url} />
            <div className="font-black text-sm truncate">{awayName}</div>
            <div className="flex flex-wrap justify-center gap-1.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => openQuickPicker(m, 'away', 'goal')}
                className="px-3.5 py-2 rounded-xl bg-[#94CB25] hover:brightness-110 text-black text-xs font-black transition"
              >
                ⚽ + هدف
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => openQuickPicker(m, 'away', 'yellow')}
                className="px-2.5 py-2 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/30 text-amber-300 text-xs font-bold"
                title="تسجيل إنذار للاعب"
              >
                🟨 إنذار
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => openQuickPicker(m, 'away', 'red')}
                className="px-2.5 py-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-300 text-xs font-bold"
                title="تسجيل طرد للاعب"
              >
                🟥 طرد
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => openQuickPicker(m, 'away', 'sub')}
                className="px-2.5 py-2 rounded-xl bg-sky-400/15 hover:bg-sky-400/25 border border-sky-400/30 text-sky-300 text-xs font-bold"
                title="تبديل لاعب"
              >
                🔄 تبديل
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => patchMatch(m, { away_score: Math.max(0, m.away_score - 1) })}
                className="px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-[#a1a8b0]"
                title="إنقاص هدف"
              >
                -1
              </button>
            </div>
          </div>
        </div>

        {/* Instant 1-Tap Player Picker Drawer (Appears immediately upon clicking +Goal / Yellow / Red / Sub) */}
        {isPickerOpenForThis ? (
          <div className="rounded-2xl bg-[#101610] border border-[#94CB25]/50 p-3.5 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-black text-white">
                <span className={`px-2.5 py-0.5 rounded-full border ${EVENT_TYPE_META[quickAction.type].badgeCls}`}>
                  {EVENT_TYPE_META[quickAction.type].icon} {EVENT_TYPE_META[quickAction.type].label}
                </span>
                <span>لصالح: {activeTeamName}</span>
              </div>

              <div className="flex items-center gap-2">
                <label className="text-[11px] text-[#a1a8b0]">الدقيقة:</label>
                <input
                  value={quickAction.minuteOverride}
                  onChange={(e) =>
                    setQuickAction({ ...quickAction, minuteOverride: e.target.value })
                  }
                  placeholder="15"
                  className="w-16 h-7 rounded-lg bg-black border border-white/15 px-2 text-center text-[#94CB25] font-bold"
                />
                <button
                  type="button"
                  onClick={() => setQuickAction(null)}
                  className="p-1 rounded-lg bg-white/10 text-[#a1a8b0] hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Optional Assist picker before clicking the Goal scorer */}
            {quickAction.type === 'goal' && activeTeamSquad.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] text-[#a1a8b0] font-bold">صانع الهدف (اختياري):</span>
                <select
                  value={quickAction.assistPlayerId}
                  onChange={(e) =>
                    setQuickAction({ ...quickAction, assistPlayerId: e.target.value })
                  }
                  className="h-8 rounded-lg bg-black border border-white/15 px-2.5 text-xs text-white"
                >
                  <option value="">بدون تحديد صانع هدف</option>
                  {activeTeamSquad.map((p) => (
                    <option key={p.id} value={p.id}>
                      ({p.shirt_number}) {p.name_ar}
                    </option>
                  ))}
                </select>

                <label className="inline-flex items-center gap-1.5 text-[11px] text-[#94CB25] font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={quickAction.syncScore}
                    onChange={(e) =>
                      setQuickAction({ ...quickAction, syncScore: e.target.checked })
                    }
                    className="accent-[#94CB25]"
                  />
                  <span>زيادة النتيجة (+1) تلقائياً</span>
                </label>
              </div>
            ) : null}

            {/* 1-Tap Squad Player Chips */}
            {activeTeamSquad.length > 0 && quickAction.type !== 'note' ? (
              <div className="space-y-1.5">
                <div className="text-[11px] text-[#a1a8b0]">اضغط على اللاعب للتسجيل الفوري:</div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void submitQuickEvent(m, null)}
                    className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-[#94CB25] hover:text-black font-black text-[11px] transition"
                  >
                    <Check className="w-3 h-3 inline ml-1" />
                    <span>تسجيل مباشر (بدون اسم لاعب)</span>
                  </button>
                  {activeTeamSquad.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      disabled={busy}
                      onClick={() => void submitQuickEvent(m, p)}
                      className="group px-3 py-1.5 rounded-xl bg-black hover:bg-[#94CB25] border border-white/15 hover:border-[#94CB25] text-white hover:text-black font-bold text-[11px] transition flex items-center gap-1.5"
                    >
                      <span className="text-[#94CB25] group-hover:text-black font-black">
                        #{p.shirt_number}
                      </span>
                      <span>{p.name_ar}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Manual Free-Text Input (Fallback or Custom Event/Note) */}
            <div className="flex gap-2">
              <input
                value={quickAction.customText}
                onChange={(e) => setQuickAction({ ...quickAction, customText: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void submitQuickEvent(m, null);
                  }
                }}
                placeholder={
                  quickAction.type === 'note'
                    ? 'اكتب الملاحظة أو الحدث (مثال: ركلة جزاء ضائعة / وقت بدل ضائع 3 دقائق)...'
                    : 'أو اكتب اسم اللاعب / تفاصيل مخصصة واضغط تسجيل...'
                }
                className="flex-1 h-9 rounded-xl bg-black border border-white/15 px-3 text-xs text-white outline-none focus:border-[#94CB25]"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => void submitQuickEvent(m, null)}
                className="px-4 h-9 rounded-xl bg-[#94CB25] text-black font-black text-xs"
              >
                تسجيل
              </button>
            </div>
          </div>
        ) : null}

        {/* Quick Custom Note Button + Existing Events Timeline */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
          <div className="flex flex-wrap gap-1.5 flex-1">
            {(m.scorers ?? []).length === 0 ? (
              <span className="text-[11px] text-[#6c737c]">
                اضغط على (+ هدف / إنذار / طرد / تبديل) تحت أي فريق لإضافة الأحداث بضغطة واحدة.
              </span>
            ) : (
              (m.scorers ?? []).map((ev, idx) => (
                <span
                  key={`${ev}-${idx}`}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold ${formatEventChipClass(
                    ev
                  )}`}
                >
                  <span>{/^[⚽🟨🟥🔄🔁📝]/.test(ev.trim()) ? ev : `⚽ ${ev}`}</span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      patchMatch(
                        m,
                        { scorers: (m.scorers ?? []).filter((_, i) => i !== idx) },
                        'تم حذف الحدث من سجل المباراة'
                      )
                    }
                    className="text-red-400 hover:text-red-300"
                    title="حذف الحدث"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {m.mvp_player_name ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-300 text-[11px] font-black">
                <Award className="w-3.5 h-3.5" />
                <span>نجم المباراة: {m.mvp_player_name}</span>
              </span>
            ) : null}
            <button
              type="button"
              onClick={() => openQuickPicker(m, 'none', 'note')}
              className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-[11px] font-bold text-[#d1d5db]"
            >
              + ملاحظة مخصصة
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <section className="space-y-4">
      {activeMatch ? (
        renderMatchLiveRoom(activeMatch)
      ) : (
        <>
          {/* Top Broadcast & League Command Header */}
      <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-500/15 border border-red-500/30 text-red-400 flex items-center justify-center shrink-0">
            <Radio className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-black">غرفة إدارة المباريات والبث المباشر (دوري سباعي)</h2>
            <p className="text-[11px] text-[#a1a8b0]">
              عداد تلقائي يعد مع انطلاق المباراة • تسجيل الأهداف والأحداث بنقرة على اللاعب • مزامنة الترتيب فوراً
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-red-500/15 border border-red-500/30 text-red-400 font-black">
            <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
            <span>{counts.live} مباشر</span>
          </span>
          <span className="px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/10 text-[#a1a8b0] font-bold">
            {counts.upcoming} قادمة
          </span>
          {counts.postponed > 0 ? (
            <span className="px-2.5 py-1.5 rounded-xl bg-amber-400/10 border border-amber-400/25 text-amber-300 font-bold">
              {counts.postponed} مؤجلة
            </span>
          ) : null}
          <span className="px-2.5 py-1.5 rounded-xl bg-[#94CB25]/10 border border-[#94CB25]/25 text-[#94CB25] font-bold">
            {counts.finished} منتهية
          </span>

          <button
            type="button"
            disabled={busy}
            onClick={() => void handleRecalculateFromMatches()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-[#94CB25]/20 hover:text-[#94CB25] font-bold transition"
          >
            <Trophy className="w-3.5 h-3.5 text-[#94CB25]" />
            <span>مزامنة الترتيب</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!bulkTargetRound) {
                setBulkTargetRound(dayFilter !== 'الكل' ? dayFilter : dayOptions[1] ?? '');
              }
              setShowBulkRound((v) => !v);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 font-bold transition"
          >
            <CalendarCog className="w-3.5 h-3.5 text-[#94CB25]" />
            <span>جدولة جولة</span>
          </button>

          {counts.upcoming + counts.postponed > 0 ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => setShowClearUpcomingConfirm(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-red-300 font-bold transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>مسح القادمة</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => setShowGenerator((v) => !v)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-[#94CB25]/20 hover:text-[#94CB25] font-extrabold transition"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#94CB25]" />
            <span>توليد الجولات</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#94CB25] text-black font-black"
          >
            <Plus className="w-4 h-4" />
            <span>{showCreate ? 'إغلاق' : 'مباراة جديدة'}</span>
          </button>
        </div>
      </div>

      {/* Pro 7v7 Fixture Generator */}
      {showGenerator ? (
        <form
          onSubmit={handleGenerateFixtures}
          className="rounded-2xl bg-[#0b0d0b] border border-[#94CB25]/40 p-4 space-y-3 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
            <div>
              <h3 className="font-black text-sm text-[#94CB25]">
                مولّد جدول الدوري السباعي الذكي (Round-Robin)
              </h3>
              <p className="text-[11px] text-[#a1a8b0]">
                يولّد كافة الجولات لجميع الأندية النشطة ({activeLeagueClubs.length} نادٍ) مع توزيع مواعيد متتابعة لمباريات الملعب.
              </p>
            </div>
            <button type="button" onClick={() => setShowGenerator(false)} className="text-[#a1a8b0]">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[#a1a8b0] mb-1">نظام الدوري</label>
              <select
                value={genDoubleRound ? 'double' : 'single'}
                onChange={(e) => setGenDoubleRound(e.target.value === 'double')}
                className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
              >
                <option value="single">دور واحد</option>
                <option value="double">ذهاب وإياب</option>
              </select>
            </div>

            <div>
              <label className="block text-[#a1a8b0] mb-1">بداية أول مباراة</label>
              <input
                value={genTime}
                onChange={(e) => setGenTime(e.target.value)}
                placeholder="19:00"
                className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
              />
            </div>

            <div>
              <label className="block text-[#a1a8b0] mb-1">الفاصل بين مباريات الجولة</label>
              <select
                value={genIntervalMins}
                onChange={(e) => setGenIntervalMins(Number(e.target.value))}
                className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
              >
                <option value={60}>60 دقيقة (متتالية)</option>
                <option value={50}>50 دقيقة</option>
                <option value={45}>45 دقيقة</option>
                <option value={0}>نفس التوقيت للجميع</option>
              </select>
            </div>

            <div>
              <label className="block text-[#a1a8b0] mb-1">مدة الشوط (سباعي)</label>
              <select
                value={genHalfDuration}
                onChange={(e) => setGenHalfDuration(Number(e.target.value))}
                className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
              >
                <option value={25}>25 دقيقة × شوطين (50د)</option>
                <option value={20}>20 دقيقة × شوطين (40د)</option>
                <option value={30}>30 دقيقة × شوطين (60د)</option>
              </select>
            </div>

            <div>
              <label className="block text-[#a1a8b0] mb-1">تاريخ/وصف الجولة (اختياري)</label>
              <input
                value={genStartDate}
                onChange={(e) => setGenStartDate(e.target.value)}
                placeholder="الجمعة 18 ديسمبر"
                className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
              />
            </div>

            <div>
              <label className="block text-[#a1a8b0] mb-1">الملعب الاحتياطي</label>
              <input
                value={genStadium}
                onChange={(e) => setGenStadium(e.target.value)}
                className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[#a1a8b0] mb-1">الحكم الافتراضي (اختياري)</label>
              <input
                value={genReferee}
                onChange={(e) => setGenReferee(e.target.value)}
                placeholder="اسم حكم المباريات"
                className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="flex items-center gap-2 text-[#a1a8b0] cursor-pointer">
              <input
                type="checkbox"
                checked={genClearUpcoming}
                onChange={(e) => setGenClearUpcoming(e.target.checked)}
                className="accent-[#94CB25]"
              />
              <span>مسح المباريات القادمة والمؤجلة قبل التوليد</span>
            </label>

            <button
              type="submit"
              disabled={busy || activeLeagueClubs.length < 2}
              className="px-5 h-9 rounded-xl bg-[#94CB25] text-black font-black disabled:opacity-40"
            >
              توليد الجدول ({activeLeagueClubs.length} فرق)
            </button>
          </div>
        </form>
      ) : null}

      {/* Bulk Round Reschedule Panel */}
      {showBulkRound ? (
        <form
          onSubmit={handleBulkReschedule}
          className="rounded-2xl bg-[#0b0d0b] border border-sky-400/35 p-4 space-y-3 text-xs"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <div>
              <h3 className="font-black text-sm text-sky-300">إعادة جدولة جولة كاملة دفعة واحدة</h3>
              <p className="text-[11px] text-[#a1a8b0]">
                تعديل موعد وملعب وحكم جميع المباريات غير المنتهية في الجولة المختارة بنقرة واحدة.
              </p>
            </div>
            <button type="button" onClick={() => setShowBulkRound(false)} className="text-[#a1a8b0]">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[#a1a8b0] mb-1">الجولة المستهدفة</label>
              <select
                value={bulkTargetRound}
                onChange={(e) => setBulkTargetRound(e.target.value)}
                className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
              >
                <option value="">اختر جولة...</option>
                {dayOptions
                  .filter((d) => d !== 'الكل')
                  .map((d) => (
                    <option key={d} value={d}>
                      {d} ({roundCounts.get(d) ?? 0} مباريات)
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block text-[#a1a8b0] mb-1">إعادة تسمية الجولة (اختياري)</label>
              <input
                value={bulkNewLabel}
                onChange={(e) => setBulkNewLabel(e.target.value)}
                placeholder="مثال: الجولة 2 — الجمعة"
                className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
              />
            </div>
            <div>
              <label className="block text-[#a1a8b0] mb-1">تاريخ الجولة (اختياري)</label>
              <input
                value={bulkDate}
                onChange={(e) => setBulkDate(e.target.value)}
                placeholder="2026-12-20"
                className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
              />
            </div>
            <div>
              <label className="block text-[#a1a8b0] mb-1">بداية التوقيت</label>
              <input
                value={bulkStartTime}
                onChange={(e) => setBulkStartTime(e.target.value)}
                placeholder="19:00"
                className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
              />
            </div>
            <div>
              <label className="block text-[#a1a8b0] mb-1">الفاصل بالدقائق</label>
              <select
                value={bulkIntervalMins}
                onChange={(e) => setBulkIntervalMins(Number(e.target.value))}
                className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
              >
                <option value={60}>60 دقيقة</option>
                <option value={50}>50 دقيقة</option>
                <option value={45}>45 دقيقة</option>
                <option value={0}>توقيت واحد للجميع</option>
              </select>
            </div>
            <div>
              <label className="block text-[#a1a8b0] mb-1">توحيد الملعب / الحكم (اختياري)</label>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  value={bulkStadium}
                  onChange={(e) => setBulkStadium(e.target.value)}
                  placeholder="الملعب"
                  className="h-9 rounded-xl bg-black border border-white/10 px-2.5"
                />
                <input
                  value={bulkReferee}
                  onChange={(e) => setBulkReferee(e.target.value)}
                  placeholder="الحكم"
                  className="h-9 rounded-xl bg-black border border-white/10 px-2.5"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className="px-5 h-9 rounded-xl bg-sky-400 text-black font-black"
            >
              تطبيق على الجولة
            </button>
          </div>
        </form>
      ) : null}

      <datalist id="round-day-presets">
        {ROUND_PRESETS.map((r) => (
          <option key={r} value={r} />
        ))}
      </datalist>

      {/* Create Match Form */}
      {showCreate ? (
        <form
          onSubmit={handleCreateMatch}
          className="rounded-2xl bg-[#0b0d0b] border border-[#94CB25]/35 p-4 grid sm:grid-cols-4 gap-3 text-xs"
        >
          <select
            value={effectiveHomeId}
            onChange={(e) => setHomeClubId(e.target.value)}
            className="h-10 rounded-xl bg-black border border-white/10 px-3"
          >
            {clubs.map((c) => (
              <option key={c.id} value={c.id}>المستضيف: {c.name_ar}</option>
            ))}
          </select>

          <select
            value={effectiveAwayId}
            onChange={(e) => setAwayClubId(e.target.value)}
            className="h-10 rounded-xl bg-black border border-white/10 px-3"
          >
            {clubs.map((c) => (
              <option key={c.id} value={c.id}>الضيف: {c.name_ar}</option>
            ))}
          </select>

          <input
            type="text"
            list="round-day-presets"
            value={matchDay}
            onChange={(e) => setMatchDay(e.target.value)}
            placeholder="اليوم أو الجولة"
            className="h-10 rounded-xl bg-black border border-white/10 px-3"
            required
          />

          <input
            value={matchDate}
            onChange={(e) => setMatchDate(e.target.value)}
            placeholder="التاريخ (مثال: 2026-12-18)"
            className="h-10 rounded-xl bg-black border border-white/10 px-3"
          />

          <input
            value={kickoffTime}
            onChange={(e) => setKickoffTime(e.target.value)}
            placeholder="التوقيت (20:30)"
            className="h-10 rounded-xl bg-black border border-white/10 px-3"
          />

          <input
            value={stadiumName}
            onChange={(e) => setStadiumName(e.target.value)}
            placeholder="اسم الملعب"
            required
            className="h-10 rounded-xl bg-black border border-white/10 px-3"
          />

          <input
            value={refereeName}
            onChange={(e) => setRefereeName(e.target.value)}
            placeholder="الحكم (اختياري)"
            className="h-10 rounded-xl bg-black border border-white/10 px-3"
          />

          <select
            value={halfDuration}
            onChange={(e) => setHalfDuration(Number(e.target.value))}
            className="h-10 rounded-xl bg-black border border-white/10 px-3"
          >
            <option value={25}>شوط 25 دقيقة (سباعي)</option>
            <option value={20}>شوط 20 دقيقة</option>
            <option value={30}>شوط 30 دقيقة</option>
          </select>

          <label className="sm:col-span-3 flex items-center gap-2 text-[#a1a8b0]">
            <input
              type="checkbox"
              checked={showOnHome}
              onChange={(e) => setShowOnHome(e.target.checked)}
              className="accent-[#94CB25]"
            />
            <span>عرض المباراة في شريط الرئيسية بالموبايل</span>
          </label>

          <button
            type="submit"
            disabled={busy}
            className="h-10 rounded-xl bg-[#94CB25] text-black font-black"
          >
            حفظ وجدولة المباراة
          </button>
        </form>
      ) : null}

      {/* LIVE COMMAND DECK (All Live Matches Active Now — Tap to Open Match Room) */}
      {liveMatches.length > 0 ? (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-xs font-black text-red-400 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
              <span>مباريات مباشرة الآن ({liveMatches.length}) — اضغط لفتح إدارة المباراة</span>
            </h3>
          </div>
          <div className="grid sm:grid-cols-2 gap-2.5">
            {liveMatches.map((m) => {
              const homeName = m.home_club?.name_ar ?? clubNameById.get(m.home_club_id) ?? 'المستضيف';
              const awayName = m.away_club?.name_ar ?? clubNameById.get(m.away_club_id) ?? 'الضيف';
              return (
                <button
                  key={`live-card-${m.id}`}
                  type="button"
                  onClick={() => openMatchRoom(m.id)}
                  className="text-right rounded-2xl bg-gradient-to-l from-red-950/35 via-[#0b0d0b] to-[#0b0d0b] border border-red-500/45 hover:border-[#94CB25] p-3.5 space-y-2 transition cursor-pointer"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-red-500 text-white font-black">
                      <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                      <span>مباشر • {m.current_minute || "1'"}</span>
                    </span>
                    <span className="font-extrabold text-[#94CB25]">إدارة المباراة ←</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 font-black text-sm text-white">
                    <span className="truncate flex-1">{homeName}</span>
                    <span className="px-2.5 py-0.5 rounded-lg bg-black border border-white/15 tabular-nums shrink-0">
                      {m.home_score} : {m.away_score}
                    </span>
                    <span className="truncate flex-1 text-left">{awayName}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Scalable Filters Toolbar */}
      <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1 bg-black border border-white/10 p-1 rounded-xl">
            {STATUS_FILTERS.map((sf) => (
              <button
                key={sf.key}
                type="button"
                onClick={() => setStatusFilter(sf.key)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold transition ${
                  statusFilter === sf.key ? 'bg-[#94CB25] text-black' : 'text-[#a1a8b0] hover:text-white'
                }`}
              >
                {sf.label}
              </button>
            ))}
          </div>

          <select
            value={dayFilter}
            onChange={(e) => setDayFilter(e.target.value)}
            className="h-9 rounded-xl bg-black border border-white/10 px-3 text-[11px] font-bold outline-none focus:border-[#94CB25]"
          >
            <option value="الكل">كل الجولات ({matches.length})</option>
            {dayOptions
              .filter((d) => d !== 'الكل')
              .map((d) => (
                <option key={d} value={d}>
                  {d} ({roundCounts.get(d) ?? 0})
                </option>
              ))}
          </select>

          <select
            value={clubFilter}
            onChange={(e) => setClubFilter(e.target.value)}
            className="h-9 rounded-xl bg-black border border-white/10 px-3 text-[11px] font-bold outline-none focus:border-[#94CB25]"
          >
            <option value="all">كل الفرق ({clubs.length})</option>
            {clubs.map((c) => (
              <option key={c.id} value={c.id}>{c.name_ar}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 text-[#a1a8b0] absolute right-3 top-2.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث بفريق، ملعب، حكم..."
              className="w-full h-9 rounded-xl bg-black border border-white/10 pr-8 pl-3 text-xs outline-none focus:border-[#94CB25]"
            />
          </div>

          {dayFilter !== 'الكل' ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handlePromoteRoundToHome(dayFilter)}
              className="h-9 px-3 rounded-xl bg-[#94CB25]/15 border border-[#94CB25]/35 text-[#94CB25] text-[11px] font-black flex items-center gap-1 shrink-0"
              title="تثبيت هذه الجولة في شريط الرئيسية بتطبيق الموبايل"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>عرض بالرئيسية</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* SCHEDULE & RESULTS LIST */}
      {displayedMatches.length === 0 ? (
        <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-8 text-center text-xs text-[#a1a8b0]">
          لا توجد مباريات مطابقة للفلتر المحدد حالياً.
        </div>
      ) : (
        <div className="space-y-2.5">
          {displayedMatches.map((m) => {
            if (m.status === 'live') return null; // Shown in live strip above

            const homeName = m.home_club?.name_ar ?? clubNameById.get(m.home_club_id) ?? 'المستضيف';
            const awayName = m.away_club?.name_ar ?? clubNameById.get(m.away_club_id) ?? 'الضيف';
            const stMeta = statusPillMeta(m.status);

            return (
              <div
                key={m.id}
                role="button"
                tabIndex={0}
                onClick={() => openMatchRoom(m.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openMatchRoom(m.id);
                  }
                }}
                className="rounded-2xl bg-[#0b0d0b] border border-white/10 hover:border-[#94CB25]/55 p-3.5 transition space-y-2.5 cursor-pointer"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2.5 py-0.5 rounded-full font-black ${stMeta.cls}`}>
                      {stMeta.label}
                    </span>
                    <span className="font-bold text-[#a1a8b0]">
                      {m.match_day}
                      {m.match_date ? ` (${m.match_date})` : ''} • {m.kickoff_time} • {m.stadium_name}
                    </span>
                    {m.referee_name ? (
                      <span className="text-[#6c737c]">• الحكم: {m.referee_name}</span>
                    ) : null}
                    {m.mvp_player_name ? (
                      <span className="inline-flex items-center gap-1 text-amber-300 font-bold">
                        <Award className="w-3 h-3" />
                        <span>{m.mvp_player_name}</span>
                      </span>
                    ) : null}
                  </div>

                  <div
                    className="flex flex-wrap items-center gap-1.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {m.status === 'upcoming' || m.status === 'postponed' ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void startFirstHalf(m)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#94CB25] hover:brightness-110 text-black font-black transition cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>ابدأ المباراة</span>
                      </button>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => openMatchRoom(m.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-[#94CB25]/20 hover:text-[#94CB25] font-bold transition cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3 h-3" />
                      <span>إدارة المباراة</span>
                    </button>

                    {m.status === 'upcoming' ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => patchMatch(m, { status: 'postponed' })}
                        className="p-1.5 rounded-lg bg-amber-400/10 text-amber-300 hover:bg-amber-400/20"
                        title="تأجيل المباراة"
                      >
                        <PauseCircle className="w-3.5 h-3.5" />
                      </button>
                    ) : null}

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setEditing(m)}
                      title="تعديل تفاصيل المباراة"
                      className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setDeleteTarget(m)}
                      title="حذف المباراة"
                      className="p-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Compact Scoreline Row */}
                <div className="grid grid-cols-11 items-center gap-2 rounded-xl bg-black/60 border border-white/5 px-3 py-2.5">
                  <div className="col-span-4 flex items-center justify-end gap-2 min-w-0">
                    <span className="font-black text-xs sm:text-sm truncate">{homeName}</span>
                    <ClubAvatar name={homeName} crestUrl={m.home_club?.crest_url} size="sm" />
                  </div>

                  <div className="col-span-3 flex flex-col items-center justify-center">
                    {m.status === 'upcoming' || m.status === 'postponed' ? (
                      <span className="text-xs font-black text-[#a1a8b0] px-2.5 py-1 rounded-lg bg-white/5">
                        {m.status === 'postponed' ? 'مؤجلة' : m.kickoff_time}
                      </span>
                    ) : (
                      <div className="flex items-center gap-2 px-3 py-1 rounded-xl bg-[#0d110d] border border-white/10 text-base font-black tabular-nums">
                        <span>{m.home_score}</span>
                        <span className="text-[#94CB25]">:</span>
                        <span>{m.away_score}</span>
                      </div>
                    )}
                  </div>

                  <div className="col-span-4 flex items-center justify-start gap-2 min-w-0">
                    <ClubAvatar name={awayName} crestUrl={m.away_club?.crest_url} size="sm" />
                    <span className="font-black text-xs sm:text-sm truncate">{awayName}</span>
                  </div>
                </div>

                {(m.scorers ?? []).length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {(m.scorers ?? []).slice(0, 6).map((ev, idx) => (
                      <span
                        key={`${ev}-${idx}`}
                        className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${formatEventChipClass(
                          ev
                        )}`}
                      >
                        {ev}
                      </span>
                    ))}
                    {(m.scorers ?? []).length > 6 ? (
                      <span className="text-[10px] text-[#6c737c] px-1">
                        +{(m.scorers ?? []).length - 6} أحداث أخرى
                      </span>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination Bar */}
      {filteredMatches.length > visibleLimit ? (
        <div className="flex items-center justify-between pt-2 text-xs text-[#a1a8b0]">
          <span>
            عرض {displayedMatches.length} من أصل {filteredMatches.length} مباراة
          </span>
          <button
            type="button"
            onClick={() => setVisibleLimit((prev) => prev + 20)}
            className="px-4 h-9 rounded-xl bg-white/10 hover:bg-[#94CB25] hover:text-black text-white font-black transition"
          >
            عرض 20 مباراة أخرى ({filteredMatches.length - displayedMatches.length} متبقية)
          </button>
        </div>
      ) : null}
        </>
      )}

      {/* Full Match Editor & Forfeit/MVP Modal */}
      {editing ? (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEditModal}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#0b0d0b] border border-[#94CB25]/40 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-black text-sm">
                تعديل المباراة:{' '}
                {editing.home_club?.name_ar ?? clubNameById.get(editing.home_club_id)} ×{' '}
                {editing.away_club?.name_ar ?? clubNameById.get(editing.away_club_id)}
              </h3>
              <button type="button" onClick={() => setEditing(null)} className="text-[#a1a8b0]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-[#a1a8b0] mb-1">اليوم / الجولة</label>
                <input
                  type="text"
                  list="round-day-presets"
                  value={editing.match_day}
                  onChange={(e) => setEditing({ ...editing, match_day: e.target.value })}
                  className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                />
              </div>
              <div>
                <label className="block text-[#a1a8b0] mb-1">تاريخ المباراة</label>
                <input
                  value={editing.match_date ?? ''}
                  onChange={(e) => setEditing({ ...editing, match_date: e.target.value })}
                  placeholder="مثال: 2026-12-20"
                  className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                />
              </div>
              <div>
                <label className="block text-[#a1a8b0] mb-1">الحالة</label>
                <select
                  value={editing.status}
                  onChange={(e) =>
                    setEditing({ ...editing, status: e.target.value as MatchRecord['status'] })
                  }
                  className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                >
                  <option value="upcoming">قادمة</option>
                  <option value="live">مباشر الآن</option>
                  <option value="postponed">مؤجلة</option>
                  <option value="finished">انتهت</option>
                </select>
              </div>
              <div>
                <label className="block text-[#a1a8b0] mb-1">الملعب</label>
                <input
                  value={editing.stadium_name}
                  onChange={(e) => setEditing({ ...editing, stadium_name: e.target.value })}
                  className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                />
              </div>
              <div>
                <label className="block text-[#a1a8b0] mb-1">وقت البداية</label>
                <input
                  value={editing.kickoff_time}
                  onChange={(e) => setEditing({ ...editing, kickoff_time: e.target.value })}
                  className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                />
              </div>
              <div>
                <label className="block text-[#a1a8b0] mb-1">الحكم</label>
                <input
                  value={editing.referee_name ?? ''}
                  onChange={(e) => setEditing({ ...editing, referee_name: e.target.value })}
                  placeholder="اسم حكم اللقاء"
                  className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                />
              </div>
              <div>
                <label className="block text-[#a1a8b0] mb-1">مدة الشوط (بالدقائق)</label>
                <input
                  type="number"
                  min={10}
                  max={45}
                  value={editing.half_duration ?? 25}
                  onChange={(e) =>
                    setEditing({ ...editing, half_duration: Number(e.target.value) || 25 })
                  }
                  className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                />
              </div>
              <div>
                <label className="block text-[#a1a8b0] mb-1">أهداف المستضيف</label>
                <input
                  type="number"
                  min={0}
                  value={editing.home_score}
                  onChange={(e) => setEditing({ ...editing, home_score: Number(e.target.value) || 0 })}
                  className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                />
              </div>
              <div>
                <label className="block text-[#a1a8b0] mb-1">أهداف الضيف</label>
                <input
                  type="number"
                  min={0}
                  value={editing.away_score}
                  onChange={(e) => setEditing({ ...editing, away_score: Number(e.target.value) || 0 })}
                  className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[#a1a8b0] mb-1">رجل المباراة (MVP)</label>
                <select
                  value={editing.mvp_player_id ?? ''}
                  onChange={(e) => {
                    const pid = e.target.value;
                    const pl = players.find((p) => p.id === pid);
                    setEditing({
                      ...editing,
                      mvp_player_id: pid || null,
                      mvp_player_name: pl ? pl.name_ar : null
                    });
                  }}
                  className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                >
                  <option value="">لم يتم التحديد</option>
                  {players
                    .filter(
                      (p) =>
                        p.club_id === editing.home_club_id || p.club_id === editing.away_club_id
                    )
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name_ar} ({p.club_id ? clubNameById.get(p.club_id) ?? '' : ''})
                      </option>
                    ))}
                </select>
              </div>
              <div className="flex items-end pb-1.5">
                <label className="flex items-center gap-2 text-xs text-[#a1a8b0] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editing.show_on_home}
                    onChange={(e) => setEditing({ ...editing, show_on_home: e.target.checked })}
                    className="accent-[#94CB25]"
                  />
                  <span>عرض في الرئيسية</span>
                </label>
              </div>
              <div className="col-span-2 sm:col-span-3">
                <label className="block text-[#a1a8b0] mb-1">ملاحظات المباراة / القرار الإداري</label>
                <input
                  value={editing.match_notes ?? ''}
                  onChange={(e) => setEditing({ ...editing, match_notes: e.target.value })}
                  placeholder="مثال: فوز إداري لانسحاب المنافس أو تأجيل بسبب الطقس"
                  className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                />
              </div>
            </div>

            <div className="rounded-xl bg-black/60 border border-white/10 p-3 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="text-[#a1a8b0] font-bold">قرار إداري سريع:</span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setEditing({
                      ...editing,
                      status: 'finished',
                      home_score: 3,
                      away_score: 0,
                      current_minute: 'انتهت (إداري)',
                      match_notes: 'احتساب فوز إداري 3-0 للمستضيف'
                    })
                  }
                  className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-[#94CB25]/20 hover:text-[#94CB25] font-bold"
                >
                  فوز إداري للمستضيف (3-0)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setEditing({
                      ...editing,
                      status: 'finished',
                      home_score: 0,
                      away_score: 3,
                      current_minute: 'انتهت (إداري)',
                      match_notes: 'احتساب فوز إداري 3-0 للضيف'
                    })
                  }
                  className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-[#94CB25]/20 hover:text-[#94CB25] font-bold"
                >
                  فوز إداري للضيف (0-3)
                </button>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 h-9 rounded-xl bg-white/10 text-xs font-bold"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-5 h-9 rounded-xl bg-[#94CB25] text-black text-xs font-black"
              >
                حفظ التعديلات
              </button>
            </div>
          </form>
        </div>
      ) : null}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="حذف المباراة"
        message={`هل أنت متأكد من حذف مباراة ${
          deleteTarget?.home_club?.name_ar ?? clubNameById.get(deleteTarget?.home_club_id ?? '')
        }؟`}
        busy={busy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteMatch}
      />

      <ConfirmModal
        open={showClearUpcomingConfirm}
        title="مسح جميع المباريات القادمة والمؤجلة"
        message={`هل أنت متأكد من حذف جميع المباريات القادمة والمؤجلة (${
          counts.upcoming + counts.postponed
        } مباراة)؟ لن تتأثر المباريات المباشرة أو المنتهية.`}
        busy={busy}
        onCancel={() => setShowClearUpcomingConfirm(false)}
        onConfirm={confirmClearUpcomingMatches}
      />
    </section>
  );
}
