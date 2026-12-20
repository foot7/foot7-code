import React, { useMemo } from 'react';
import {
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { LayersIcon, WhatsAppSvg } from '../components/SvgIcons';
import { buildRefreshControl, Foot7LogoBadge } from '../components/UiPrimitives';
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

/** Standalone sub-page inside Personal Account rendering only the selected section. */
export function AccountInfoScreen({
  initialSection = 'about'
}: {
  initialSection?: AccountInfoSectionKey;
}) {
  const { gutter, contentWidth, isTablet } = useResponsive();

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

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.scrollContent,
        { paddingHorizontal: gutter },
        isTablet && { width: contentWidth, alignSelf: 'center' }
      ]}
      refreshControl={buildRefreshControl(isFetching, () => {
        void refetch();
      })}
    >
      {initialSection === 'about' ? (
        <View style={styles.card}>
          <View style={styles.heroCenter}>
            <Foot7LogoBadge size={54} />
            <Text style={styles.pageTitle}>{aboutTitle}</Text>
            <Text style={styles.pageSubtitle}>منصة FOOT7 • مصر</Text>
          </View>
          <View style={styles.divider} />
          <Text style={styles.bodyText}>{aboutBody}</Text>
        </View>
      ) : null}

      {initialSection === 'what_we_do' ? (
        <View style={styles.card}>
          <View style={styles.rowHeader}>
            <View style={styles.softIconCircle}>
              <LayersIcon size={20} color={COLORS.lime} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.rowTitle}>{whatTitle}</Text>
              <Text style={styles.pageSubtitle}>ما تقدمه منصة FOOT7</Text>
            </View>
          </View>
          <View style={styles.divider} />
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
      ) : null}

      {initialSection === 'contact' ? (
        <View style={styles.card}>
          <View style={styles.heroCenter}>
            <View style={styles.waHeroCircle}>
              <WhatsAppSvg size={26} color="#4ade80" />
            </View>
            <Text style={styles.pageTitle}>تواصل مع الإدارة</Text>
            <Text style={styles.contactLead}>
              للاستفسار عن المشاركة في الدوري أو الأندية أو سوق الانتقالات
            </Text>
          </View>

          {formattedPhone ? (
            <View style={styles.phoneRow}>
              <Text style={styles.phoneLabel}>رقم واتساب الإدارة</Text>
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
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bgApp },
  scrollContent: { paddingVertical: 20, gap: 14 },
  card: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.07)',
    borderRadius: 20,
    padding: 20,
    gap: 16
  },
  heroCenter: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4
  },
  pageTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textMain,
    textAlign: 'center'
  },
  pageSubtitle: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12
  },
  softIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(148, 203, 37, 0.1)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  rowTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: COLORS.textMain
  },
  waHeroCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(37, 211, 102, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2
  },
  contactLead: {
    fontSize: 13,
    lineHeight: 20,
    fontWeight: '500',
    color: COLORS.textSecondary,
    textAlign: 'center'
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.06)'
  },
  bodyText: {
    fontSize: 14,
    lineHeight: 25,
    fontWeight: '500',
    color: '#e5e7eb'
  },
  bulletList: { gap: 0 },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 12
  },
  bulletDivider: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.05)'
  },
  bulletNum: {
    width: 24,
    height: 24,
    borderRadius: 8,
    backgroundColor: 'rgba(148, 203, 37, 0.11)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2
  },
  bulletNumText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: COLORS.lime
  },
  bulletText: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 23,
    fontWeight: '500',
    color: '#e5e7eb'
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.bgSurface2,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12
  },
  phoneLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary
  },
  phoneNumber: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.lime,
    writingDirection: 'ltr'
  },
  whatsappBtn: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    backgroundColor: 'rgba(37, 211, 102, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.34)',
    borderRadius: 14,
    paddingHorizontal: 16
  },
  whatsappText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#f3f4f6'
  },
  whatsappDisabledBox: {
    backgroundColor: COLORS.bgSurface2,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 14,
    alignItems: 'center'
  },
  whatsappDisabledText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
    textAlign: 'center'
  }
});
