import React, { useEffect, useRef } from 'react';
import { Animated, ScrollView, StyleSheet, View, type DimensionValue, type ViewStyle } from 'react-native';
import { COLORS } from '../theme/colors';
import { useResponsive } from '../theme/responsive';

/**
 * Shared 60fps native-driver pulse hook so every skeleton block animates
 * on the UI thread with zero JS frame drops.
 */
function useSkeletonOpacity(): Animated.Value {
  const opacity = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.78,
          duration: 750,
          useNativeDriver: true
        }),
        Animated.timing(opacity, {
          toValue: 0.35,
          duration: 750,
          useNativeDriver: true
        })
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return opacity;
}

function SkelBox({
  opacity,
  width,
  height,
  radius = 10,
  style
}: {
  opacity: Animated.Value;
  width: DimensionValue;
  height: number;
  radius?: number;
  style?: ViewStyle;
}) {
  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius: radius,
          backgroundColor: '#1a201b',
          opacity
        },
        style
      ]}
    />
  );
}

export function HomeSkeleton() {
  const opacity = useSkeletonOpacity();
  const { gutter, scale, contentWidth, isTablet } = useResponsive();

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.padBottom,
        { paddingHorizontal: gutter, paddingTop: 14 },
        isTablet && { width: contentWidth, alignSelf: 'center' }
      ]}
    >
      <View style={styles.headRow}>
        <SkelBox opacity={opacity} width={110} height={16} radius={6} />
        <SkelBox opacity={opacity} width={54} height={14} radius={6} />
      </View>

      <View style={styles.hRow}>
        {[0, 1].map((i) => (
          <View key={i} style={[styles.card, { width: 226, gap: 12 }]}>
            <View style={styles.between}>
              <SkelBox opacity={opacity} width={90} height={11} />
              <SkelBox opacity={opacity} width={38} height={16} radius={99} />
            </View>
            <View style={styles.between}>
              <SkelBox opacity={opacity} width={36} height={36} radius={18} />
              <SkelBox opacity={opacity} width={44} height={20} />
              <SkelBox opacity={opacity} width={36} height={36} radius={18} />
            </View>
            <SkelBox opacity={opacity} width="100%" height={10} />
          </View>
        ))}
      </View>

      <View style={[styles.headRow, { marginTop: 18 }]}>
        <SkelBox opacity={opacity} width={96} height={16} radius={6} />
        <SkelBox opacity={opacity} width={48} height={14} radius={6} />
      </View>

      {[0, 1].map((i) => (
        <View key={i} style={[styles.card, { marginBottom: 12, padding: 0, overflow: 'hidden' }]}>
          <View style={{ padding: 12, gap: 10 }}>
            <View style={styles.between}>
              <View style={styles.rowGap}>
                <SkelBox opacity={opacity} width={28} height={28} radius={14} />
                <View style={{ gap: 5 }}>
                  <SkelBox opacity={opacity} width={110} height={12} />
                  <SkelBox opacity={opacity} width={55} height={10} />
                </View>
              </View>
              <SkelBox opacity={opacity} width={54} height={18} radius={99} />
            </View>
            <SkelBox opacity={opacity} width="92%" height={14} />
            <SkelBox opacity={opacity} width="60%" height={12} />
          </View>
          <SkelBox opacity={opacity} width="100%" height={scale(168)} radius={0} />
        </View>
      ))}
    </ScrollView>
  );
}

export function LeagueSkeleton() {
  const opacity = useSkeletonOpacity();
  const { gutter, cardGap, twoColWidth, contentWidth, isTablet } = useResponsive();

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.padBottom,
        { paddingHorizontal: gutter, paddingTop: 14, gap: 12 },
        isTablet && { width: contentWidth, alignSelf: 'center' }
      ]}
    >
      <View style={styles.between}>
        <SkelBox opacity={opacity} width={120} height={16} radius={6} />
        <SkelBox opacity={opacity} width={54} height={14} radius={6} />
      </View>

      <View style={styles.card}>
        {[0, 1, 2, 3, 4, 5].map((r) => (
          <View key={r} style={[styles.between, { paddingVertical: 10 }]}>
            <SkelBox opacity={opacity} width={22} height={22} radius={11} />
            <SkelBox opacity={opacity} width="44%" height={13} />
            <SkelBox opacity={opacity} width={20} height={12} />
            <SkelBox opacity={opacity} width={20} height={12} />
            <SkelBox opacity={opacity} width={28} height={14} />
          </View>
        ))}
      </View>

      <SkelBox opacity={opacity} width={96} height={16} radius={6} style={{ marginTop: 4 }} />
      <View style={[styles.wrapGrid, { gap: cardGap }]}>
        {[0, 1, 2, 3].map((i) => (
          <SkelBox key={i} opacity={opacity} width={twoColWidth} height={68} radius={14} />
        ))}
      </View>
    </ScrollView>
  );
}

export function ClubsSkeleton() {
  const opacity = useSkeletonOpacity();
  const { gutter, scale, contentWidth, isTablet } = useResponsive();
  const crest = scale(74);

  return (
    <View
      style={[
        styles.screen,
        { paddingHorizontal: gutter, paddingTop: 12, gap: 10 },
        isTablet && { width: contentWidth, alignSelf: 'center' }
      ]}
    >
      <SkelBox opacity={opacity} width="100%" height={44} radius={14} />
      <View style={styles.rowGap}>
        <SkelBox opacity={opacity} width={72} height={34} radius={11} />
        <SkelBox opacity={opacity} width={110} height={34} radius={11} />
        <SkelBox opacity={opacity} width={110} height={34} radius={11} />
      </View>

      {[0, 1, 2, 3, 4].map((i) => (
        <View key={i} style={[styles.card, styles.between, { padding: 11 }]}>
          <View style={[styles.rowGap, { flex: 1 }]}>
            <SkelBox opacity={opacity} width={crest} height={crest} radius={16} />
            <View style={{ gap: 7, flex: 1 }}>
              <SkelBox opacity={opacity} width="65%" height={14} />
              <SkelBox opacity={opacity} width="45%" height={11} />
              <SkelBox opacity={opacity} width="35%" height={11} />
            </View>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 5 }}>
            <SkelBox opacity={opacity} width={52} height={14} />
            <SkelBox opacity={opacity} width={36} height={10} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function PlayersSkeleton() {
  const opacity = useSkeletonOpacity();
  const { gutter, cardGap, twoColWidth, scale, contentWidth, isTablet } = useResponsive();

  return (
    <View
      style={[
        styles.screen,
        { paddingHorizontal: gutter, paddingTop: 12, gap: 10 },
        isTablet && { width: contentWidth, alignSelf: 'center' }
      ]}
    >
      <SkelBox opacity={opacity} width="100%" height={44} radius={14} />
      <View style={styles.rowGap}>
        {[58, 62, 62, 62].map((w, idx) => (
          <SkelBox key={idx} opacity={opacity} width={w} height={34} radius={11} />
        ))}
      </View>

      <View style={[styles.wrapGrid, { gap: cardGap, marginTop: 4 }]}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={[styles.card, { width: twoColWidth, padding: 0, overflow: 'hidden' }]}>
            <SkelBox opacity={opacity} width="100%" height={scale(126)} radius={0} />
            <View style={{ padding: 10, gap: 8 }}>
              <SkelBox opacity={opacity} width="78%" height={14} />
              <SkelBox opacity={opacity} width="60%" height={10} />
              <View style={styles.between}>
                <SkelBox opacity={opacity} width={54} height={14} />
                <SkelBox opacity={opacity} width={28} height={28} radius={14} />
              </View>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

export function MatchesSkeleton() {
  const opacity = useSkeletonOpacity();
  const { gutter, contentWidth, isTablet } = useResponsive();

  return (
    <View
      style={[
        styles.screen,
        { paddingHorizontal: gutter, paddingTop: 12, gap: 12 },
        isTablet && { width: contentWidth, alignSelf: 'center' }
      ]}
    >
      <View style={styles.rowGap}>
        {[64, 64, 72, 72].map((w, idx) => (
          <SkelBox key={idx} opacity={opacity} width={w} height={34} radius={11} />
        ))}
      </View>

      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={[styles.card, { gap: 12 }]}>
          <View style={styles.between}>
            <SkelBox opacity={opacity} width={110} height={11} />
            <SkelBox opacity={opacity} width={44} height={16} radius={99} />
          </View>
          <View style={styles.between}>
            <SkelBox opacity={opacity} width={38} height={38} radius={19} />
            <SkelBox opacity={opacity} width={52} height={22} />
            <SkelBox opacity={opacity} width={38} height={38} radius={19} />
          </View>
          <SkelBox opacity={opacity} width="100%" height={11} />
        </View>
      ))}
    </View>
  );
}

export function ClubDetailSkeleton() {
  const opacity = useSkeletonOpacity();
  const { gutter, scale, contentWidth, isTablet } = useResponsive();
  const crest = scale(74);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.padBottom,
        isTablet && { width: contentWidth, alignSelf: 'center' }
      ]}
    >
      <View style={[styles.rowGap, { padding: gutter, backgroundColor: COLORS.bgSurface }]}>
        <SkelBox opacity={opacity} width={crest} height={crest} radius={16} />
        <View style={{ flex: 1, gap: 8 }}>
          <SkelBox opacity={opacity} width="65%" height={18} />
          <SkelBox opacity={opacity} width="50%" height={12} />
          <SkelBox opacity={opacity} width="45%" height={12} />
        </View>
      </View>

      <View style={[styles.between, { paddingHorizontal: gutter, paddingVertical: 14 }]}>
        <SkelBox opacity={opacity} width="28%" height={16} />
        <SkelBox opacity={opacity} width="28%" height={16} />
        <SkelBox opacity={opacity} width="28%" height={16} />
      </View>

      <View style={{ paddingHorizontal: gutter, gap: 10 }}>
        <SkelBox opacity={opacity} width="100%" height={92} radius={16} />
        <SkelBox opacity={opacity} width="100%" height={68} radius={16} />
        <SkelBox opacity={opacity} width="100%" height={scale(165)} radius={14} />
      </View>
    </ScrollView>
  );
}

export function PlayerDetailSkeleton() {
  const opacity = useSkeletonOpacity();
  const { gutter, scale, contentWidth, isTablet } = useResponsive();
  const ring = scale(116);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.padBottom,
        isTablet && { width: contentWidth, alignSelf: 'center' }
      ]}
    >
      <View style={[styles.rowGap, { padding: gutter, backgroundColor: COLORS.bgSurface }]}>
        <SkelBox opacity={opacity} width={ring} height={ring} radius={ring / 2} />
        <View style={{ flex: 1, gap: 8 }}>
          <SkelBox opacity={opacity} width="72%" height={18} />
          <SkelBox opacity={opacity} width="55%" height={12} />
          <SkelBox opacity={opacity} width={112} height={46} radius={10} />
        </View>
      </View>

      <View style={{ paddingHorizontal: gutter, gap: 10, marginTop: 12 }}>
        <SkelBox opacity={opacity} width="100%" height={138} radius={16} />
        <SkelBox opacity={opacity} width="100%" height={68} radius={16} />
        <SkelBox opacity={opacity} width="100%" height={164} radius={16} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bgApp },
  padBottom: { paddingBottom: 28 },
  headRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  hRow: { flexDirection: 'row', gap: 10 },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  wrapGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  card: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 16,
    padding: 12
  }
});
