import React from 'react';
import {
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useQuery } from '@tanstack/react-query';
import { foot7Api, isSafeExternalHttpUrl } from '../lib/api';
import { writeCachedQuery } from '../lib/cacheSnapshot';
import { buildWhatsAppChatUrl } from '../lib/whatsapp';
import { COLORS } from '../theme/colors';
import type { AppAboutSettings } from '../types';
import { WhatsAppSvg } from './SvgIcons';
import { Foot7LogoBadge, HeroSpotlightBackdrop } from './UiPrimitives';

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

export function AboutModal({
  visible,
  onClose
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { width, height } = useWindowDimensions();

  const { data } = useQuery({
    queryKey: ['about'],
    queryFn: async ({ signal }) => {
      const res = await foot7Api.getAbout(signal);
      void writeCachedQuery('about', res);
      return res;
    },
    enabled: visible,
    staleTime: 30_000
  });

  if (!visible) return null;

  const about = data?.about ?? FALLBACK_ABOUT;
  const waUrl = buildWhatsAppChatUrl(
    about.whatsapp_phone,
    'مرحباً إدارة دوري FOOT7، أرغب في التواصل والاستفسار من خلال التطبيق.'
  );
  const cardWidth = Math.min(width - 28, 520);
  const maxBodyHeight = Math.round(height * 0.62);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <View style={[styles.card, { width: cardWidth }]}>
          <HeroSpotlightBackdrop />

          {/* Modal Header */}
          <View style={styles.headerRow}>
            <View style={styles.brandGroup}>
              <Foot7LogoBadge size={34} />
              <View>
                <Text style={styles.brandTitle}>FOOT7</Text>
                <Text style={styles.brandSub}>عن المنصة والإدارة</Text>
              </View>
            </View>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={onClose}
              hitSlop={10}
              accessibilityLabel="إغلاق"
              style={styles.closeBtn}
            >
              <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M18 6 6 18M6 6l12 12"
                  stroke="#FFFFFF"
                  strokeWidth={2.2}
                  strokeLinecap="round"
                />
              </Svg>
            </TouchableOpacity>
          </View>

          <ScrollView
            style={{ maxHeight: maxBodyHeight }}
            contentContainerStyle={styles.scrollBody}
            showsVerticalScrollIndicator={false}
          >
            {/* Who We Are */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionHead}>
                <View style={styles.accentBar} />
                <Text style={styles.sectionTitle}>
                  {about.about_title || FALLBACK_ABOUT.about_title}
                </Text>
              </View>
              <Text style={styles.sectionBody}>
                {about.about_body || FALLBACK_ABOUT.about_body}
              </Text>
            </View>

            {/* What We Do */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionHead}>
                <View style={styles.accentBar} />
                <Text style={styles.sectionTitle}>
                  {about.what_we_do_title || FALLBACK_ABOUT.what_we_do_title}
                </Text>
              </View>
              <Text style={styles.sectionBody}>
                {about.what_we_do_body || FALLBACK_ABOUT.what_we_do_body}
              </Text>
            </View>

            {/* Management WhatsApp */}
            {waUrl && isSafeExternalHttpUrl(waUrl) ? (
              <TouchableOpacity
                activeOpacity={0.82}
                style={styles.whatsappBtn}
                onPress={() => {
                  void Linking.openURL(waUrl).catch(() => {});
                }}
              >
                <WhatsAppSvg size={18} color="#4ade80" />
                <Text style={styles.whatsappText}>
                  {about.whatsapp_label || FALLBACK_ABOUT.whatsapp_label}
                </Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.whatsappDisabledBox}>
                <Text style={styles.whatsappDisabledText}>
                  رقم تواصل واتساب الإدارة غير متاح حالياً
                </Text>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.82)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14
  },
  card: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#090c09',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    padding: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.65,
    shadowRadius: 26,
    elevation: 16
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
    marginBottom: 12
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  brandTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: COLORS.textMain
  },
  brandSub: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.lime,
    marginTop: 1
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  scrollBody: {
    gap: 10,
    paddingBottom: 2
  },
  sectionCard: {
    backgroundColor: COLORS.bgSurface2,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 15,
    padding: 14,
    gap: 8
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  accentBar: {
    width: 3.5,
    height: 15,
    borderRadius: 2,
    backgroundColor: COLORS.lime
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: COLORS.textMain
  },
  sectionBody: {
    fontSize: 12.5,
    lineHeight: 21,
    fontWeight: '600',
    color: '#d1d5db'
  },
  whatsappBtn: {
    height: 48,
    marginTop: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    backgroundColor: 'rgba(37, 211, 102, 0.1)',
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
    paddingVertical: 11,
    paddingHorizontal: 14,
    alignItems: 'center'
  },
  whatsappDisabledText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.textSecondary
  }
});
