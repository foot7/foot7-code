import React, { useCallback, useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  I18nManager,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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

/** Slide-over side bar drawer displaying configurable About & What We Do sections + Management WhatsApp. */
export function AboutModal({
  visible,
  onClose
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const drawerWidth = Math.min(Math.round(width * 0.84), 340);
  const closedOffset = I18nManager.isRTL ? -drawerWidth : drawerWidth;

  const slideX = useRef(new Animated.Value(closedOffset)).current;
  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const closingRef = useRef(false);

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

  useEffect(() => {
    if (!visible) return;
    closingRef.current = false;
    slideX.setValue(closedOffset);
    backdropOpacity.setValue(0);
    Animated.parallel([
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: 210,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true
      }),
      Animated.timing(slideX, {
        toValue: 0,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true
      })
    ]).start();
  }, [visible, closedOffset, slideX, backdropOpacity]);

  const handleClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    Animated.parallel([
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: 160,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true
      }),
      Animated.timing(slideX, {
        toValue: closedOffset,
        duration: 190,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true
      })
    ]).start(() => {
      closingRef.current = false;
      onClose();
    });
  }, [backdropOpacity, slideX, closedOffset, onClose]);

  if (!visible) return null;

  const about = data?.about ?? FALLBACK_ABOUT;
  const waUrl = buildWhatsAppChatUrl(
    about.whatsapp_phone,
    'مرحباً إدارة دوري FOOT7، أرغب في التواصل والاستفسار من خلال التطبيق.'
  );

  const topSafePad = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight ?? 28) + 8 : 18
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <View style={styles.overlayRoot}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdropTint, { opacity: backdropOpacity }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
        </Animated.View>

        <Animated.View
          style={[
            styles.drawerPanel,
            {
              width: drawerWidth,
              paddingTop: topSafePad,
              paddingBottom: Math.max(insets.bottom, 16),
              transform: [{ translateX: slideX }]
            }
          ]}
        >
          <HeroSpotlightBackdrop />

          {/* Drawer Brand Header */}
          <View style={styles.headerRow}>
            <View style={styles.brandGroup}>
              <Foot7LogoBadge size={36} />
              <View>
                <Text style={styles.brandTitle}>FOOT7</Text>
                <Text style={styles.brandSub}>عن المنصة والإدارة</Text>
              </View>
            </View>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleClose}
              hitSlop={10}
              accessibilityLabel="إغلاق القائمة الجانبية"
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

          {/* Scrollable About & What We Do Content */}
          <ScrollView
            style={styles.scrollArea}
            contentContainerStyle={styles.scrollBody}
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.groupTag}>ABOUT • عن التطبيق</Text>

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
          </ScrollView>

          {/* Pinned Bottom Contact Section */}
          <View style={styles.footerWrap}>
            <Text style={styles.groupTag}>التواصل المباشر</Text>
            {waUrl && isSafeExternalHttpUrl(waUrl) ? (
              <TouchableOpacity
                activeOpacity={0.82}
                style={styles.whatsappBtn}
                onPress={() => {
                  void Linking.openURL(waUrl).catch(() => {});
                }}
              >
                <WhatsAppSvg size={19} color="#4ade80" />
                <Text style={styles.whatsappText} numberOfLines={1}>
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
            <Text style={styles.versionNote}>FOOT7 League Official</Text>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlayRoot: {
    flex: 1,
    alignItems: 'flex-end'
  },
  backdropTint: {
    backgroundColor: 'rgba(0, 0, 0, 0.76)'
  },
  drawerPanel: {
    flex: 1,
    height: '100%',
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#070907',
    borderStartWidth: 1,
    borderStartColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 4, height: 0 },
    shadowOpacity: 0.7,
    shadowRadius: 24,
    elevation: 20
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
    marginBottom: 14
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  brandTitle: {
    fontSize: 16,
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
  scrollArea: {
    flex: 1
  },
  scrollBody: {
    gap: 10,
    paddingBottom: 14
  },
  groupTag: {
    fontSize: 10.5,
    fontWeight: '800',
    color: COLORS.textMuted,
    letterSpacing: 0.5,
    marginBottom: 2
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
  footerWrap: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
    gap: 8
  },
  whatsappBtn: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    backgroundColor: 'rgba(37, 211, 102, 0.11)',
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.36)',
    borderRadius: 14,
    paddingHorizontal: 14
  },
  whatsappText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#e5e7eb',
    flexShrink: 1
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
  },
  versionNote: {
    textAlign: 'center',
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.textMuted,
    marginTop: 2
  }
});
