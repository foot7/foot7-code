import React, { useEffect, useMemo, useState } from 'react';
import {
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { ExclamationIcon, StarIcon, VerifiedCheckSvg, WhatsAppSvg } from '../components/SvgIcons';
import {
  buildRefreshControl,
  Foot7LogoBadge,
  HeroSpotlightBackdrop,
  InlineSectionHead
} from '../components/UiPrimitives';
import { foot7Api, isSafeExternalHttpUrl } from '../lib/api';
import { writeCachedQuery } from '../lib/cacheSnapshot';
import { buildWhatsAppChatUrl, normalizeWhatsAppDigits } from '../lib/whatsapp';
import { COLORS } from '../theme/colors';
import { useResponsive } from '../theme/responsive';
import type { AppAboutSettings } from '../types';

export type AccountInfoSectionKey = 'about' | 'what_we_do' | 'contact';

const FALLBACK_ABOUT: AppAboutSettings = {
  about_title: 'من نحن',
  about_body:
    'منصة FOOT7 الرسمية لمتابعة دوري كرة القدم السباعي في مصر؛ تجمع أخبار الدوري وجدول الترتيب والأندية وسوق انتقالات اللاعبين في مكان واحد.',
  what_we_do_title: 'ماذا نقدم',
  what_we_do_body:
    '• تغطية مستمرة لأخبار ومستجدات دوري FOOT7.\n• متابعة جدول الترتيب والهدافين وصانعي الألعاب.\n• عرض ملفات الأندية واللاعبين وسوق الانتقالات المباشر.',
  whatsapp_phone: '',
  whatsapp_label: 'تواصل عبر واتساب مع الإدارة',
  updated_at: ''
};

export function AccountInfoScreen({
  initialSection = 'about'
}: {
  initialSection?: AccountInfoSectionKey;
}) {
  const { gutter, contentWidth, isTablet } = useResponsive();
  const [activeTab, setActiveTab] = useState<AccountInfoSectionKey>(initialSection);

  useEffect(() => {
    setActiveTab(initialSection);
  }, [initialSection]);

  const { data, isFetching, refetch } = useQuery({
    queryKey: ['about'],
    queryFn: async ({ signal }) => {
      const res = await foot7Api.getAbout(signal);
      void writeCachedQuery('about', res);
      return res;
    },
    staleTime: 30_000
  });

  const about = data?.about ?? FALLBACK_ABOUT;
  const aboutTitle = about.about_title || FALLBACK_ABOUT.about_title;
  const aboutBody = about.about_body || FALLBACK_ABOUT.about_body;
  const whatTitle = about.what_we_do_title || FALLBACK_ABOUT.what_we_do_title;
  const whatBody = about.what_we_do_body || FALLBACK_ABOUT.what_we_do_body;
  const waLabel = about.whatsapp_label || FALLBACK_ABOUT.whatsapp_label;

  const whatLines = useMemo(
    () =>
      whatBody
        .split('\n')
        .map((line) => line.replace(/^[\s•\-*]+/, '').trim())
        .filter(Boolean),
    [whatBody]
  );

  const waUrl = buildWhatsAppChatUrl(
    about.whatsapp_phone,
    'مرحباً إدارة دوري FOOT7، أرغب في التواصل والاستفسار من خلال التطبيق.'
  );
  const formattedPhone = normalizeWhatsAppDigits(about.whatsapp_phone);

  const tabs: { key: AccountInfoSectionKey; label: string }[] = [
    { key: 'about', label: aboutTitle },
    { key: 'what_we_do', label: whatTitle },
    { key: 'contact', label: 'تواصل واتساب' }
  ];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.scrollContent,
        isTablet && { width: contentWidth, alignSelf: 'center' }
      ]}
      refreshControl={buildRefreshControl(isFetching, () => {
        void refetch();
      })}
    >
      {/* Compact Brand Header */}
      <View style={[styles.heroBox, { paddingHorizontal: gutter }]}>
        <HeroSpotlightBackdrop />
        <Foot7LogoBadge size={44} />
        <View style={{ flex: 1, gap: 3 }}>
          <View style={styles.brandRow}>
            <Text style={styles.brandTitle}>FOOT7</Text>
            <VerifiedCheckSvg size={14} />
          </View>
          <Text style={styles.brandSub}>عن التطبيق والدعم المباشر</Text>
        </View>
      </View>

      {/* Top Segmented Sub-Tabs */}
      <View style={styles.tabRow}>
        {tabs.map((t) => {
          const active = activeTab === t.key;
          return (
            <TouchableOpacity
              key={t.key}
              activeOpacity={0.8}
              style={[styles.subTab, active && styles.subTabActive]}
              onPress={() => setActiveTab(t.key)}
            >
              <Text style={[styles.subTabText, active && styles.subTabTextActive]} numberOfLines={1}>
                {t.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Active Page Content */}
      <View style={[styles.pageWrap, { paddingHorizontal: gutter }]}>
        {activeTab === 'about' ? (
          <>
            <InlineSectionHead title={aboutTitle} badgeText="FOOT7 Official" />
            <View style={styles.card}>
              <View style={styles.cardIconRow}>
                <View style={styles.iconCircle}>
                  <ExclamationIcon size={17} color={COLORS.lime} />
                </View>
                <Text style={styles.cardHeading}>{aboutTitle}</Text>
              </View>
              <Text style={styles.bodyText}>{aboutBody}</Text>
            </View>
          </>
        ) : null}

        {activeTab === 'what_we_do' ? (
          <>
            <InlineSectionHead title={whatTitle} badgeText={`${whatLines.length || 1} نقاط`} />
            <View style={styles.card}>
              <View style={styles.cardIconRow}>
                <View style={styles.iconCircle}>
                  <StarIcon size={16} color={COLORS.lime} />
                </View>
                <Text style={styles.cardHeading}>{whatTitle}</Text>
              </View>

              {whatLines.length > 1 ? (
                <View style={styles.bulletList}>
                  {whatLines.map((line, idx) => (
                    <View
                      key={`${idx}-${line.slice(0, 12)}`}
                      style={[styles.bulletRow, idx > 0 && styles.bulletDivider]}
                    >
                      <View style={styles.bulletNum}>
                        <Text style={styles.bulletNumText}>{idx + 1}</Text>
                      </View>
                      <Text style={styles.bulletText}>{line}</Text>
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={styles.bodyText}>{whatBody}</Text>
              )}
            </View>
          </>
        ) : null}

        {activeTab === 'contact' ? (
          <>
            <InlineSectionHead title="تواصل مع الإدارة" badgeText="واتساب" />
            <View style={styles.card}>
              <View style={styles.cardIconRow}>
                <View style={[styles.iconCircle, styles.waIconCircle]}>
                  <WhatsAppSvg size={18} color="#4ade80" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardHeading}>الدعم والتواصل المباشر</Text>
                  <Text style={styles.cardSubText}>
                    للاستفسارات أو اقتراحات الأندية واللاعبين في دوري FOOT7
                  </Text>
                </View>
              </View>

              {formattedPhone ? (
                <View style={styles.phoneBadge}>
                  <Text style={styles.phoneLabel}>رقم الإدارة</Text>
                  <Text style={styles.phoneNumber}>+{formattedPhone}</Text>
                </View>
              ) : null}

              {waUrl && isSafeExternalHttpUrl(waUrl) ? (
                <TouchableOpacity
                  activeOpacity={0.82}
                  style={styles.whatsappBtn}
                  onPress={() => {
                    void Linking.openURL(waUrl).catch(() => {});
                  }}
                >
                  <WhatsAppSvg size={19} color="#4ade80" />
                  <Text style={styles.whatsappText}>{waLabel}</Text>
                </TouchableOpacity>
              ) : (
                <View style={styles.whatsappDisabledBox}>
                  <Text style={styles.whatsappDisabledText}>
                    سيتم إضافة رقم واتساب الإدارة من لوحة التحكم قريباً
                  </Text>
                </View>
              )}
            </View>
          </>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bgApp },
  scrollContent: { paddingBottom: 30 },
  heroBox: {
    position: 'relative',
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 16,
    backgroundColor: '#090c09',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  brandTitle: { fontSize: 17, fontWeight: '900', color: COLORS.textMain },
  brandSub: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: '#060806',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle
  },
  subTab: { flex: 1, paddingVertical: 12, paddingHorizontal: 6, alignItems: 'center' },
  subTabActive: { borderBottomWidth: 2.5, borderBottomColor: COLORS.lime },
  subTabText: { fontSize: 12, fontWeight: '800', color: COLORS.textMuted },
  subTabTextActive: { color: COLORS.lime },
  pageWrap: { paddingTop: 14, gap: 10 },
  card: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 18,
    padding: 16,
    gap: 12
  },
  cardIconRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: COLORS.limeSoft,
    borderWidth: 1,
    borderColor: COLORS.limeBorder,
    alignItems: 'center',
    justifyContent: 'center'
  },
  waIconCircle: {
    backgroundColor: 'rgba(37, 211, 102, 0.12)',
    borderColor: 'rgba(74, 222, 128, 0.35)'
  },
  cardHeading: { fontSize: 14.5, fontWeight: '900', color: COLORS.textMain },
  cardSubText: { fontSize: 11.5, fontWeight: '600', color: COLORS.textSecondary, marginTop: 2 },
  bodyText: { fontSize: 13.5, lineHeight: 23, fontWeight: '600', color: '#d1d5db' },
  bulletList: { gap: 0 },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 10
  },
  bulletDivider: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.06)'
  },
  bulletNum: {
    width: 22,
    height: 22,
    borderRadius: 7,
    backgroundColor: COLORS.limeSoft,
    borderWidth: 1,
    borderColor: COLORS.limeBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2
  },
  bulletNumText: { fontSize: 11, fontWeight: '900', color: COLORS.lime },
  bulletText: { flex: 1, fontSize: 13, lineHeight: 21, fontWeight: '600', color: '#e5e7eb' },
  phoneBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.bgSurface2,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 10
  },
  phoneLabel: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  phoneNumber: { fontSize: 13, fontWeight: '900', color: COLORS.lime, writingDirection: 'ltr' },
  whatsappBtn: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    backgroundColor: 'rgba(37, 211, 102, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.36)',
    borderRadius: 14,
    paddingHorizontal: 16
  },
  whatsappText: { fontSize: 13.5, fontWeight: '800', color: '#e5e7eb' },
  whatsappDisabledBox: {
    backgroundColor: COLORS.bgSurface2,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center'
  },
  whatsappDisabledText: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary }
});
