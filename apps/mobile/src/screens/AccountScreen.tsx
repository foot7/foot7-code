import React from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { AccountFavClubSkeleton } from '../components/SkeletonLoaders';
import {
  ChevronLeftIcon,
  CrestEmblemSvg,
  ExclamationIcon,
  StarIcon,
  VerifiedCheckSvg,
  WhatsAppSvg
} from '../components/SvgIcons';
import { InlineSectionHead } from '../components/UiPrimitives';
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
    subtitle: string;
    isWhatsApp?: boolean;
    icon: React.ReactNode;
  }[] = [
    {
      key: 'about',
      title: about?.about_title || 'من نحن',
      subtitle: 'تعرف على منصة FOOT7 الرسمية',
      icon: <ExclamationIcon size={17} color={COLORS.lime} />
    },
    {
      key: 'what_we_do',
      title: about?.what_we_do_title || 'ماذا نقدم',
      subtitle: 'أخبار الدوري، الترتيب، والانتقالات',
      icon: <StarIcon size={16} color={COLORS.lime} />
    },
    {
      key: 'contact',
      title: 'تواصل واتساب مع الإدارة',
      subtitle: 'الدعم المباشر واستفسارات الدوري',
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
      <View style={styles.cardCenter}>
        <Image source={BUNDLED_ASSETS.userAvatar} style={styles.avatar} />
        <View style={styles.inlineRow}>
          <Text style={styles.title}>{fan.full_name}</Text>
          <VerifiedCheckSvg size={15} />
        </View>
        <Text style={styles.rolePill}>مشجع • Fan</Text>
        <Text style={styles.sub}>{fan.email}</Text>
      </View>

      {fan.fav_club_id && isFavLoading && !clubsData ? <AccountFavClubSkeleton /> : null}
      {favClub ? (
        <TouchableOpacity
          activeOpacity={0.85}
          style={styles.favClubCard}
          onPress={() => onOpenClub(favClub.id)}
        >
          <View style={[styles.inlineRow, { flex: 1 }]}>
            {favClub.crest_url ? (
              <Image
                source={{ uri: favClub.crest_url }}
                style={{ width: 38, height: 38, borderRadius: 10 }}
                resizeMode="cover"
              />
            ) : (
              <CrestEmblemSvg size={38} />
            )}
            <View style={{ flex: 1 }}>
              <Text style={styles.title} numberOfLines={1}>{favClub.name_ar}</Text>
              <Text style={styles.sub} numberOfLines={1}>{favClub.city}</Text>
            </View>
          </View>
          <Text style={styles.rolePill}>{favClub.points} ن</Text>
        </TouchableOpacity>
      ) : null}

      <InlineSectionHead title="عن المنصة والتواصل" />

      <View style={styles.menuCard}>
        {infoTabs.map((item, idx) => (
          <TouchableOpacity
            key={item.key}
            activeOpacity={0.8}
            style={[styles.menuRow, idx > 0 && styles.menuDivider]}
            onPress={() => onOpenInfoSection(item.key)}
          >
            <View style={[styles.menuIconBox, item.isWhatsApp && styles.menuIconWa]}>
              {item.icon}
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.menuTitle} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={styles.menuSub} numberOfLines={1}>
                {item.subtitle}
              </Text>
            </View>
            <ChevronLeftIcon size={15} color={item.isWhatsApp ? '#4ade80' : COLORS.lime} />
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity activeOpacity={0.8} style={styles.logoutBtn} onPress={onLogout}>
        <Text style={styles.logoutText}>تسجيل الخروج</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bgApp },
  wrap: { paddingVertical: 16, gap: 12 },
  cardCenter: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
    gap: 7
  },
  avatar: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 2,
    borderColor: COLORS.lime
  },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 16, fontWeight: '900', color: COLORS.textMain },
  sub: { fontSize: 12.5, color: COLORS.textSecondary, fontWeight: '600' },
  rolePill: {
    backgroundColor: COLORS.limeSoft,
    color: COLORS.lime,
    fontSize: 11,
    fontWeight: '800',
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderRadius: 99,
    overflow: 'hidden'
  },
  favClubCard: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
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
    paddingVertical: 13
  },
  menuDivider: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.06)'
  },
  menuIconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: COLORS.limeSoft,
    borderWidth: 1,
    borderColor: COLORS.limeBorder,
    alignItems: 'center',
    justifyContent: 'center'
  },
  menuIconWa: {
    backgroundColor: 'rgba(37, 211, 102, 0.12)',
    borderColor: 'rgba(74, 222, 128, 0.34)'
  },
  menuTitle: { fontSize: 13.5, fontWeight: '900', color: COLORS.textMain },
  menuSub: { fontSize: 11, fontWeight: '600', color: COLORS.textSecondary },
  logoutBtn: {
    height: 46,
    marginTop: 4,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  logoutText: { fontSize: 13.5, fontWeight: '800', color: '#f87171' }
});
