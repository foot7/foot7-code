import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { BUNDLED_ASSETS } from '../lib/media';
import { COLORS } from '../theme/colors';
import { useResponsive } from '../theme/responsive';

export function SplashScreen({
  ready,
  onEnter
}: {
  ready: boolean;
  onEnter: () => void;
}) {
  const { scale } = useResponsive();
  const logoScale = useRef(new Animated.Value(0.24)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const [minDelayDone, setMinDelayDone] = useState(false);
  const enteredRef = useRef(false);

  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 700,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true
        }),
        Animated.timing(logoScale, {
          toValue: 1.05,
          duration: 1250,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true
        })
      ]),
      Animated.timing(logoScale, {
        toValue: 1,
        duration: 280,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true
      })
    ]).start();

    const timer = setTimeout(() => {
      setMinDelayDone(true);
    }, 2300);

    return () => clearTimeout(timer);
  }, [logoOpacity, logoScale]);

  useEffect(() => {
    if (ready && minDelayDone && !enteredRef.current) {
      enteredRef.current = true;
      onEnter();
    }
  }, [ready, minDelayDone, onEnter]);

  return (
    <View style={styles.splash}>
      <Animated.View
        style={{
          opacity: logoOpacity,
          transform: [{ scale: logoScale }]
        }}
      >
        <Image
          source={BUNDLED_ASSETS.logoFullDark}
          style={{ width: scale(260), height: scale(56) }}
          resizeMode="contain"
        />
      </Animated.View>
    </View>
  );
}

const SLIDES = [
  {
    img: BUNDLED_ASSETS.onb1,
    t1: 'تابع الدوري',
    t2: 'لحظة بلحظة',
    desc: 'استعرض جدول الترتيب، نتائج المباريات المباشرة، ومواعيد المواجهات في مكان واحد.',
    cta: 'التالي',
    skip: true
  },
  {
    img: BUNDLED_ASSETS.onb2,
    t1: 'الأندية والنجوم',
    t2: 'في مكان واحد',
    desc: 'تعرّف على تشكيلات الفرق، بطاقات النجوم، وقائمة الهدافين وصناع اللعب في كل جولة.',
    cta: 'التالي',
    skip: true
  },
  {
    img: BUNDLED_ASSETS.onb3,
    t1: 'بيانات وإحصائيات',
    t2: 'شاملة ومحدّثة',
    desc: 'منصة عرض متكاملة لأخبار FOOT7 League، القيم السوقية، واللقطات المصوّرة.',
    cta: 'ابدأ الآن',
    skip: false
  }
];

export function OnboardingScreen({ onDone }: { onDone: () => void }) {
  const [idx, setIdx] = useState(0);
  const { height, fontScale, contentWidth, isTablet } = useResponsive();
  const slide = SLIDES[idx];
  const heroHeight = Math.round(Math.min(Math.max(height * 0.46, 230), 420));

  return (
    <View style={styles.onbRoot}>
      <View style={[styles.heroWrap, { height: heroHeight }]}>
        <Image source={slide.img} style={styles.heroImg} resizeMode="cover" />
        <View style={styles.heroCurve} />
      </View>

      <View
        style={[
          styles.body,
          isTablet && { width: contentWidth, alignSelf: 'center' }
        ]}
      >
        <View style={styles.copyWrap}>
          <Text style={[styles.title, { fontSize: fontScale(24) }]}>{slide.t1}</Text>
          <Text style={[styles.titleLime, { fontSize: fontScale(24) }]}>{slide.t2}</Text>
          <Text style={[styles.desc, { fontSize: fontScale(13.5) }]}>{slide.desc}</Text>

          <View style={styles.dots}>
            {SLIDES.map((_, i) => (
              <View key={i} style={[styles.dot, i === idx && styles.dotActive]} />
            ))}
          </View>
        </View>

        <View style={styles.actions}>
          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.ctaBtn}
            onPress={() => {
              if (idx < SLIDES.length - 1) setIdx(idx + 1);
              else onDone();
            }}
          >
            <Text style={styles.ctaText}>{slide.cta}</Text>
          </TouchableOpacity>
          {slide.skip ? (
            <TouchableOpacity activeOpacity={0.75} style={styles.skipBtn} onPress={onDone}>
              <Text style={styles.skipText}>تخطي</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: COLORS.bgApp,
    alignItems: 'center',
    justifyContent: 'center'
  },
  onbRoot: {
    flex: 1,
    backgroundColor: COLORS.bgApp
  },
  heroWrap: {
    position: 'relative',
    backgroundColor: '#050805'
  },
  heroImg: {
    width: '100%',
    height: '100%'
  },
  heroCurve: {
    position: 'absolute',
    bottom: -2,
    left: -16,
    right: -16,
    height: 44,
    backgroundColor: COLORS.bgApp,
    borderTopLeftRadius: 44,
    borderTopRightRadius: 44,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)'
  },
  body: {
    flex: 1,
    paddingHorizontal: 22,
    paddingBottom: 24,
    paddingTop: 8,
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  copyWrap: {
    width: '100%',
    alignItems: 'center'
  },
  title: {
    fontWeight: '900',
    color: COLORS.textMain,
    textAlign: 'center'
  },
  titleLime: {
    fontWeight: '900',
    color: COLORS.lime,
    textAlign: 'center'
  },
  desc: {
    marginTop: 10,
    lineHeight: 22,
    color: COLORS.textSecondary,
    textAlign: 'center'
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 7,
    marginTop: 16
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.2)'
  },
  dotActive: {
    width: 24,
    backgroundColor: COLORS.lime
  },
  actions: {
    width: '100%',
    gap: 8
  },
  ctaBtn: {
    height: 48,
    borderRadius: 999,
    backgroundColor: COLORS.lime,
    alignItems: 'center',
    justifyContent: 'center'
  },
  ctaText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#000000'
  },
  skipBtn: {
    paddingVertical: 8,
    alignItems: 'center'
  },
  skipText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary
  }
});
