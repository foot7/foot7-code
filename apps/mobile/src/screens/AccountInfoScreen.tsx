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
import { InfoCircleIcon, LayersIcon, WhatsAppSvg } from '../components/SvgIcons';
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
        { paddingHorizontal: gutter },
        isTablet && { width: contentWidth, alignSelf: 'center' }
      ]}
      refreshControl={buildRefreshControl(isFetching, () => {
        void refetch();
      })}
    >
      {/* Sleek Segmented Switcher */}
      <View style={styles.segmentWrap}>
        {tabs.map((t) => {
          const active = activeTab === t.key;
          return (
            <TouchableOpacity
              key={t.key}
              activeOpacity={0.8}
              style={[styles.segmentBtn, active && styles.segmentBtnActive]}
              onPress={() => setActiveTab(t.key)}
            >
              <Text
                style={[styles.segmentText, active && styles.segmentTextActive]}
                numberOfLines={1}
              >
                {t.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Clean Single-Card Page Content */}
      {activeTab === 'about' ? (
        <View style={styles.card}>
          <View style={styles.cardTopRow}>
            <Foot7LogoBadge size={38} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.cardTitle}>{aboutTitle}</Text>
              <Text style={styles.cardSub}>FOOT7 League • مصر</Text>
            </View>
            <View style={styles.softIconBox}>
              <InfoCircleIcon size={18} color={COLORS.lime} />
            </View>
          </View>
          <View style={styles.divider} />
          <Text style={styles.bodyText}>{aboutBody}</Text>
        </View>
      ) : null}

      {activeTab === 'what_we_do' ? (
        <View style={styles.card}>
          <View style={styles.cardTopRow}>
            <View style={styles.softIconBox}>
              <LayersIcon size={18} color={COLORS.lime} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.cardTitle}>{whatTitle}</Text>
              <Text style={styles.cardSub}>خدمات منصة FOOT7</Text>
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

      {activeTab === 'contact' ? (
        <View style={styles.card}>
          <View style={styles.cardTopRow}>
            <View style={[styles.softIconBox, styles.waIconBox]}>
              <WhatsAppSvg size={18} color="#4ade80" />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.cardTitle}>تواصل مع الإدارة</Text>
              <Text style={styles.cardSub}>الرد المباشر عبر واتساب</Text>
            </View>
          </View>
          <View style={styles.divider} />
          <Text style={styles.bodyText}>
            للاستفسار عن المشاركة في الدوري أو الأندية أو سوق الانتقالات، تواصل مع فريق الإدارة مباشرة.
          </Text>

          {formattedPhone ? (
            <View style={styles.phoneRow}>
              <Text style={styles.phoneLabel}>الرقم الرسمي</Text>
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
              <WhatsAppSvg size={18} color="#4ade80" />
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
  scrollContent: { paddingVertical: 16, gap: 14 },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 14,
    padding: 4,
    gap: 4
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center'
  },
  segmentBtnActive: {
    backgroundColor: '#141a13',
    borderWidth: 1,
    borderColor: 'rgba(148, 203, 37, 0.35)'
  },
  segmentText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary
  },
  segmentTextActive: {
    color: COLORS.lime,
    fontWeight: '800'
  },
  card: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 18,
    padding: 16,
    gap: 14
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12
  },
  softIconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: 'rgba(148, 203, 37, 0.1)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  waIconBox: {
    backgroundColor: 'rgba(37, 211, 102, 0.1)'
  },
  cardTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: COLORS.textMain
  },
  cardSub: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.textSecondary
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.06)'
  },
  bodyText: {
    fontSize: 13.5,
    lineHeight: 23,
    fontWeight: '500',
    color: '#d1d5db'
  },
  bulletList: { gap: 0 },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 10
  },
  bulletDivider: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.05)'
  },
  bulletNum: {
    width: 22,
    height: 22,
    borderRadius: 7,
    backgroundColor: 'rgba(148, 203, 37, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2
  },
  bulletNumText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.lime
  },
  bulletText: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 22,
    fontWeight: '500',
    color: '#e5e7eb'
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.bgSurface2,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 11
  },
  phoneLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary
  },
  phoneNumber: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.lime,
    writingDirection: 'ltr'
  },
  whatsappBtn: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    backgroundColor: 'rgba(37, 211, 102, 0.11)',
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.34)',
    borderRadius: 14,
    paddingHorizontal: 16
  },
  whatsappText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#e5e7eb'
  },
  whatsappDisabledBox: {
    backgroundColor: COLORS.bgSurface2,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center'
  },
  whatsappDisabledText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary
  }
});
