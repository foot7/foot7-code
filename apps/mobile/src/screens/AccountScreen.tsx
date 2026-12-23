import React from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useQuery } from '@tanstack/react-query';
import { AccountFavClubSkeleton } from '../components/SkeletonLoaders';
import {
  ChevronLeftIcon,
  CrestEmblemSvg,
  DefaultFanAvatarSvg,
  InfoCircleIcon,
  LayersIcon,
  LogOutIcon,
  WhatsAppSvg
} from '../components/SvgIcons';
import { Foot7LogoBadge } from '../components/UiPrimitives';
import { foot7Api } from '../lib/api';
import { BUNDLED_ASSETS } from '../lib/media';
import { COLORS } from '../theme/colors';
import { useResponsive } from '../theme/responsive';
import type { FanUser } from '../types';
import type { AccountInfoSectionKey } from './AccountInfoScreen';

export function AccountScreen({
  fan,
  onOpenClub,
  onOpenInfoSection,
  onLogout
}: {
  fan: FanUser;
  onOpenClub: (id: string) => void;
  onOpenInfoSection: (section: AccountInfoSectionKey) => void;
  onLogout: () => void;
}) {
  const { gutter, contentWidth, isTablet } = useResponsive();

  const { data: clubsData, isLoading: isFavLoading } = useQuery({
    queryKey: ['clubs', 'all'],
    queryFn: ({ signal }) => foot7Api.getClubs('all', signal),
    enabled: Boolean(fan.fav_club_id),
    staleTime: 60_000
  });

  const { data: aboutData } = useQuery({
    queryKey: ['about'],
    queryFn: ({ signal }) => foot7Api.getAbout(signal),
    staleTime: 60_000
  });

  const clubs = clubsData?.clubs ?? [];
  const favClub = fan.fav_club_id ? clubs.find((c) => c.id === fan.fav_club_id) : undefined;
  const about = aboutData?.about;

  const infoTabs: {
    key: AccountInfoSectionKey;
    title: string;
    isWhatsApp?: boolean;
    icon: React.ReactNode;
  }[] = [
    {
      key: 'about',
      title: about?.about_title || 'من نحن',
      icon: <InfoCircleIcon size={18} color={COLORS.lime} />
    },
    {
      key: 'what_we_do',
      title: about?.what_we_do_title || 'ماذا نقدم',
      icon: <LayersIcon size={18} color={COLORS.lime} />
    },
    {
      key: 'contact',
      title: 'تواصل واتساب مع الإدارة',
      isWhatsApp: true,
      icon: <WhatsAppSvg size={17} color="#4ade80" />
    }
  ];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.wrap,
        { paddingHorizontal: gutter },
        isTablet && { width: contentWidth, alignSelf: 'center' }
      ]}
    >
      {/* Cover Banner + Default Silhouette Avatar Header */}
      <View style={styles.profileCard}>
        <View style={styles.coverBox}>
          <Image
            source={BUNDLED_ASSETS.heroPitch}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
          />
          <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="fanCoverGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <Stop offset="0%" stopColor="#000000" stopOpacity="0.28" />
                <Stop offset="55%" stopColor="#070907" stopOpacity="0.62" />
                <Stop offset="100%" stopColor="#0b0d0b" stopOpacity="1" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#fanCoverGrad)" />
          </Svg>
          <View style={styles.coverBrandBadge}>
            <Foot7LogoBadge size={26} />
          </View>
        </View>

        <View style={styles.profileBody}>
          <View style={styles.defaultAvatarCircle}>
            <DefaultFanAvatarSvg size={32} color={COLORS.lime} />
          </View>
          <Text style={styles.userName} numberOfLines={1}>
            {fan.full_name}
          </Text>
          <Text style={styles.userEmail} numberOfLines={1}>
            {fan.email}
          </Text>
        </View>
      </View>

      {/* Favorite Club */}
      {fan.fav_club_id && isFavLoading && !clubsData ? <AccountFavClubSkeleton /> : null}
      {favClub ? (
        <TouchableOpacity
          activeOpacity={0.82}
          style={styles.favClubCard}
          onPress={() => onOpenClub(favClub.id)}
        >
          <View style={styles.favClubLeft}>
            {favClub.crest_url ? (
              <Image
                source={{ uri: favClub.crest_url }}
                style={styles.clubCrest}
                resizeMode="cover"
              />
            ) : (
              <CrestEmblemSvg size={36} />
            )}
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.favLabel}>النادي المفضل</Text>
              <Text style={styles.favName} numberOfLines={1}>
                {favClub.name_ar}
              </Text>
            </View>
          </View>
          <ChevronLeftIcon size={15} color={COLORS.textMuted} />
        </TouchableOpacity>
      ) : null}

      {/* Simple Grouped Tabs & Info Pages */}
      <View style={styles.sectionBlock}>
        <Text style={styles.sectionLabel}>عن التطبيق والتواصل</Text>
        <View style={styles.menuCard}>
          {infoTabs.map((item, idx) => (
            <TouchableOpacity
              key={item.key}
              activeOpacity={0.78}
              style={[styles.menuRow, idx > 0 && styles.menuDivider]}
              onPress={() => onOpenInfoSection(item.key)}
            >
              <View style={[styles.menuIconPill, item.isWhatsApp && styles.menuIconWa]}>
                {item.icon}
              </View>
              <Text style={styles.menuTitle} numberOfLines={1}>
                {item.title}
              </Text>
              <ChevronLeftIcon size={15} color={COLORS.textMuted} />
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Understated Logout Button */}
      <TouchableOpacity activeOpacity={0.8} style={styles.logoutBtn} onPress={onLogout}>
        <LogOutIcon size={17} color="#f87171" />
        <Text style={styles.logoutText}>تسجيل الخروج</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bgApp },
  wrap: { paddingVertical: 16, gap: 14 },
  profileCard: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 20,
    overflow: 'hidden'
  },
  coverBox: {
    height: 92,
    width: '100%',
    position: 'relative',
    backgroundColor: '#0c110b'
  },
  coverBrandBadge: {
    position: 'absolute',
    top: 10,
    end: 12
  },
  profileBody: {
    paddingHorizontal: 16,
    paddingBottom: 18,
    alignItems: 'center',
    gap: 4
  },
  defaultAvatarCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    marginTop: -34,
    marginBottom: 4,
    backgroundColor: '#121612',
    borderWidth: 2,
    borderColor: 'rgba(148, 203, 37, 0.55)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  userName: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textMain,
    textAlign: 'center'
  },
  userEmail: {
    fontSize: 12.5,
    fontWeight: '500',
    color: COLORS.textSecondary,
    textAlign: 'center'
  },
  favClubCard: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10
  },
  favClubLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12
  },
  clubCrest: {
    width: 36,
    height: 36,
    borderRadius: 10
  },
  favLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    color: COLORS.textMuted
  },
  favName: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textMain
  },
  sectionBlock: {
    gap: 8
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMuted,
    paddingHorizontal: 4
  },
  menuCard: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 16,
    overflow: 'hidden'
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14
  },
  menuDivider: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.05)'
  },
  menuIconPill: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(148, 203, 37, 0.1)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  menuIconWa: {
    backgroundColor: 'rgba(37, 211, 102, 0.1)'
  },
  menuTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textMain
  },
  logoutBtn: {
    height: 48,
    marginTop: 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.2)',
    backgroundColor: 'rgba(239, 68, 68, 0.07)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8
  },
  logoutText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#f87171'
  }
});
