import React from 'react';
import {
  Image,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { COLORS } from '../theme/colors';
import { useResponsive } from '../theme/responsive';
import type { MatchRecord } from '../types';
import { CrestEmblemSvg, SearchIcon } from './SvgIcons';

export const SectionTitle = React.memo(function SectionTitle({
  title,
  actionLabel,
  onAction,
  badgeText
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  badgeText?: string;
}) {
  const { gutter, fontScale } = useResponsive();
  return (
    <View style={[styles.sectionHead, { paddingHorizontal: gutter }]}>
      <View style={styles.sectionLeft}>
        <View style={styles.accentBar} />
        <Text style={[styles.sectionText, { fontSize: fontScale(14) }]}>{title}</Text>
      </View>
      {actionLabel && onAction ? (
        <TouchableOpacity
          activeOpacity={0.75}
          hitSlop={{ top: 8, bottom: 8, left: 10, right: 10 }}
          onPress={onAction}
        >
          <Text style={[styles.linkAll, { fontSize: fontScale(11.5) }]}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : badgeText ? (
        <Text style={[styles.linkAll, { fontSize: fontScale(11) }]}>{badgeText}</Text>
      ) : null}
    </View>
  );
});

export function ErrorRetryState({
  message,
  onRetry
}: {
  message?: string;
  onRetry: () => void;
}) {
  return (
    <View style={styles.centerState}>
      <View style={styles.errorBox}>
        <Text style={styles.errorTitle}>تعذر تحميل البيانات</Text>
        <Text style={styles.stateText}>
          {message || 'تأكد من اتصال الإنترنت وتشغيل الخادم ثم حاول مرة أخرى'}
        </Text>
        <TouchableOpacity activeOpacity={0.85} style={styles.retryBtn} onPress={onRetry}>
          <Text style={styles.retryText}>إعادة المحاولة</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export function EmptyState({ message }: { message: string }) {
  return (
    <View style={styles.emptyBox}>
      <Text style={styles.stateText}>{message}</Text>
    </View>
  );
}

export const SearchBox = React.memo(function SearchBox({
  value,
  onChangeText,
  placeholder
}: {
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
}) {
  const { gutter } = useResponsive();
  return (
    <View style={[styles.searchWrap, { paddingHorizontal: gutter }]}>
      <View style={styles.searchField}>
        <SearchIcon size={16} color={COLORS.textMuted} />
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={COLORS.textMuted}
          returnKeyType="search"
          clearButtonMode="while-editing"
          style={styles.searchInput}
        />
      </View>
    </View>
  );
});

export function FilterPillsBar<T extends string>({
  items,
  selectedKey,
  onSelect
}: {
  items: { key: T; label: string }[];
  selectedKey: T;
  onSelect: (key: T) => void;
}) {
  const { gutter } = useResponsive();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.pillsScroller}
      contentContainerStyle={{ paddingHorizontal: gutter, gap: 8, alignItems: 'center' }}
    >
      {items.map((item) => {
        const active = item.key === selectedKey;
        return (
          <TouchableOpacity
            key={item.key}
            activeOpacity={0.8}
            style={[styles.pillBtn, active && styles.pillBtnActive]}
            onPress={() => onSelect(item.key)}
          >
            <Text style={[styles.pillText, active && styles.pillTextActive]}>{item.label}</Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

export const MatchSummaryCard = React.memo(function MatchSummaryCard({
  match,
  width,
  onPress
}: {
  match: MatchRecord;
  width?: number;
  onPress?: () => void;
}) {
  const { scale, fontScale } = useResponsive();
  const isLive = match.status === 'live';
  const isFinished = match.status === 'finished';
  const isPostponed = match.status === 'postponed';
  const crestSz = scale(width ? 28 : 34);

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      disabled={!onPress}
      onPress={onPress}
      style={[
        styles.matchCard,
        width ? { width } : styles.matchCardFluid,
        isLive && styles.liveBorder
      ]}
    >
      <View style={styles.matchTopRow}>
        <Text style={styles.mutedSmall} numberOfLines={1}>
          {match.match_day}
          {match.match_date ? ` • ${match.match_date}` : ''} • {match.stadium_name}
        </Text>
        {isLive ? (
          <View style={styles.livePillWrap}>
            <View style={styles.liveDotRed} />
            <Text style={styles.liveBadgeText}>مباشر</Text>
          </View>
        ) : isFinished ? (
          <Text style={styles.finishedBadge}>انتهت</Text>
        ) : isPostponed ? (
          <Text style={styles.postponedBadge}>مؤجلة</Text>
        ) : (
          <Text style={styles.upcomingBadge}>قادمة</Text>
        )}
      </View>

      <View style={styles.matchScoreRow}>
        <View style={styles.teamCol}>
          {match.home_club?.crest_url ? (
            <Image
              source={{ uri: match.home_club.crest_url }}
              style={{ width: crestSz, height: crestSz, borderRadius: crestSz / 3 }}
            />
          ) : (
            <CrestEmblemSvg size={crestSz} />
          )}
          <Text style={[styles.teamName, { fontSize: fontScale(11) }]} numberOfLines={1}>
            {match.home_club?.name_ar ?? 'النادي'}
          </Text>
        </View>

        <View style={[styles.scoreBox, isLive && styles.scoreBoxLive]}>
          {match.status === 'upcoming' ? (
            <Text style={[styles.scoreBig, { fontSize: fontScale(17) }]}>
              {match.kickoff_time}
            </Text>
          ) : isPostponed ? (
            <Text style={[styles.scoreBig, { fontSize: fontScale(12), color: '#FBBF24' }]}>
              مؤجلة
            </Text>
          ) : (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Text style={[styles.scoreBig, { fontSize: fontScale(17) }]}>{match.home_score}</Text>
              <Text style={[styles.scoreBig, { fontSize: fontScale(17), color: COLORS.lime }]}>:</Text>
              <Text style={[styles.scoreBig, { fontSize: fontScale(17) }]}>{match.away_score}</Text>
            </View>
          )}
          {isLive && match.current_minute ? (
            <Text style={styles.liveMinuteTag}>{match.current_minute}</Text>
          ) : null}
        </View>

        <View style={styles.teamCol}>
          {match.away_club?.crest_url ? (
            <Image
              source={{ uri: match.away_club.crest_url }}
              style={{ width: crestSz, height: crestSz, borderRadius: crestSz / 3 }}
            />
          ) : (
            <CrestEmblemSvg size={crestSz} />
          )}
          <Text style={[styles.teamName, { fontSize: fontScale(11) }]} numberOfLines={1}>
            {match.away_club?.name_ar ?? 'النادي'}
          </Text>
        </View>
      </View>

      {!width && (match.scorers ?? []).length > 0 ? (
        <Text style={styles.scorersPreview} numberOfLines={1}>
          {(match.scorers ?? [])
            .map((item) => {
              const trimmed = item.trim();
              const hasLeadingMark =
                /^[\u2600-\u27BF\u{1F300}-\u{1FAFF}]/u.test(trimmed) ||
                /^(هدف|بطاقة|إنذار|طرد|تبديل|ملاحظة)/.test(trimmed);
              return hasLeadingMark ? trimmed : `⚽ ${trimmed}`;
            })
            .join(' • ')}
        </Text>
      ) : null}

      <View style={styles.matchFoot}>
        <Text style={styles.limeSmall}>{match.current_minute ?? match.kickoff_time}</Text>
        <Text style={styles.mutedSmall}>{!width && onPress ? 'أحداث المباراة ←' : match.stadium_name}</Text>
      </View>
    </TouchableOpacity>
  );
});

export function buildRefreshControl(refreshing: boolean, onRefresh: () => unknown) {
  return (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={() => {
        void onRefresh();
      }}
      tintColor={COLORS.lime}
      colors={[COLORS.lime]}
    />
  );
}

export function BottomModalSheet({
  visible,
  title,
  onClose,
  children
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity activeOpacity={1} style={styles.modalBackdrop} onPress={onClose}>
        <View style={styles.sheet} onStartShouldSetResponder={() => true}>
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetTitle}>{title}</Text>
          <ScrollView style={styles.sheetBodyScroll} showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
          <TouchableOpacity activeOpacity={0.85} style={styles.sheetClose} onPress={onClose}>
            <Text style={styles.sheetCloseText}>إغلاق</Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 14,
    paddingBottom: 8
  },
  sectionLeft: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  accentBar: { width: 3, height: 15, borderRadius: 2, backgroundColor: COLORS.lime },
  sectionText: { fontWeight: '900', color: COLORS.textMain },
  linkAll: { fontWeight: '800', color: COLORS.lime },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
    backgroundColor: COLORS.bgApp
  },
  errorBox: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
    gap: 10
  },
  errorTitle: { fontSize: 15, fontWeight: '900', color: COLORS.textMain },
  stateText: { fontSize: 12.5, fontWeight: '700', color: COLORS.textSecondary, textAlign: 'center', lineHeight: 20 },
  retryBtn: {
    marginTop: 4,
    paddingHorizontal: 22,
    height: 40,
    borderRadius: 999,
    backgroundColor: COLORS.lime,
    alignItems: 'center',
    justifyContent: 'center'
  },
  retryText: { fontSize: 13, fontWeight: '900', color: '#000000' },
  emptyBox: { paddingVertical: 32, alignItems: 'center' },
  searchWrap: { paddingTop: 12, paddingBottom: 8 },
  searchField: {
    height: 44,
    borderRadius: 14,
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  searchInput: {
    flex: 1,
    color: COLORS.textMain,
    fontSize: 13,
    textAlign: 'right'
  },
  pillsScroller: { maxHeight: 48, flexGrow: 0, marginBottom: 4 },
  pillBtn: {
    paddingHorizontal: 14,
    height: 34,
    borderRadius: 11,
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    justifyContent: 'center'
  },
  pillBtnActive: { backgroundColor: COLORS.lime, borderColor: COLORS.lime },
  pillText: { fontSize: 11.5, fontWeight: '800', color: COLORS.textSecondary },
  pillTextActive: { color: '#000000' },
  matchCard: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 16,
    padding: 12
  },
  matchCardFluid: { width: '100%' },
  liveBorder: { borderColor: 'rgba(239, 68, 68, 0.5)', backgroundColor: '#0e090a' },
  matchTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 6 },
  matchScoreRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  teamCol: { flex: 1, alignItems: 'center', gap: 5 },
  teamName: { fontWeight: '800', color: COLORS.textMain, textAlign: 'center' },
  scoreBox: {
    minWidth: 74,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: '#050705',
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center'
  },
  scoreBoxLive: { borderColor: 'rgba(239, 68, 68, 0.45)' },
  scoreBig: { fontWeight: '900', color: COLORS.textMain, textAlign: 'center' },
  liveMinuteTag: { fontSize: 9.5, fontWeight: '900', color: '#f87171', marginTop: 1 },
  scorersPreview: {
    marginTop: 8,
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textAlign: 'center'
  },
  matchFoot: {
    marginTop: 9,
    paddingTop: 7,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
    flexDirection: 'row',
    justifyContent: 'space-between'
  },
  livePillWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.red,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99
  },
  liveDotRed: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#FFFFFF' },
  liveBadgeText: { color: '#FFFFFF', fontSize: 9.5, fontWeight: '900' },
  finishedBadge: {
    backgroundColor: COLORS.limeSoft,
    color: COLORS.lime,
    fontSize: 9.5,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 99,
    overflow: 'hidden'
  },
  upcomingBadge: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    color: COLORS.textSecondary,
    fontSize: 9.5,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 99,
    overflow: 'hidden'
  },
  postponedBadge: {
    backgroundColor: 'rgba(251, 191, 36, 0.14)',
    color: '#FBBF24',
    fontSize: 9.5,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 99,
    overflow: 'hidden'
  },
  mutedSmall: { fontSize: 10.5, fontWeight: '700', color: COLORS.textSecondary },
  limeSmall: { fontSize: 10.5, fontWeight: '800', color: COLORS.lime },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.78)',
    justifyContent: 'flex-end'
  },
  sheet: {
    maxHeight: '82%',
    backgroundColor: '#0d100d',
    borderTopWidth: 1,
    borderTopColor: COLORS.limeBorder,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 28,
    gap: 12
  },
  sheetBodyScroll: { flexGrow: 0 },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignSelf: 'center',
    marginBottom: 4
  },
  sheetTitle: { fontSize: 16, fontWeight: '900', color: COLORS.textMain },
  sheetClose: {
    marginTop: 4,
    height: 46,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  sheetCloseText: { fontSize: 13.5, fontWeight: '800', color: COLORS.textMain }
});
