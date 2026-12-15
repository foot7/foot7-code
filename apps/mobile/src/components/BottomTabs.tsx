import React, { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS } from '../theme/colors';
import { useResponsive } from '../theme/responsive';
import {
  AccountNavIcon,
  ClubsNavIcon,
  HomeNavIcon,
  LeagueNavIcon,
  PlayersNavIcon
} from './SvgIcons';

export type MainTabKey = 'home' | 'league' | 'clubs' | 'players' | 'account';

interface BottomTabsProps {
  activeTab: MainTabKey | 'matches';
  onSelect: (tab: MainTabKey) => void;
}

interface TabItemConfig {
  key: MainTabKey;
  label: string;
  renderIcon: (color: string, size: number, filled: boolean) => React.ReactNode;
}

const TABS: TabItemConfig[] = [
  {
    key: 'home',
    label: 'الرئيسية',
    renderIcon: (c, s, f) => <HomeNavIcon color={c} size={s} filled={f} />
  },
  {
    key: 'league',
    label: 'الدوري',
    renderIcon: (c, s, f) => <LeagueNavIcon color={c} size={s} filled={f} />
  },
  {
    key: 'clubs',
    label: 'الأندية',
    renderIcon: (c, s, f) => <ClubsNavIcon color={c} size={s} filled={f} />
  },
  {
    key: 'players',
    label: 'الانتقالات',
    renderIcon: (c, s, f) => <PlayersNavIcon color={c} size={s} filled={f} />
  },
  {
    key: 'account',
    label: 'الحساب',
    renderIcon: (c, s, f) => <AccountNavIcon color={c} size={s} filled={f} />
  }
];

const AnimatedTabButton = React.memo(function AnimatedTabButton({
  item,
  active,
  iconSize,
  compact,
  onPress
}: {
  item: TabItemConfig;
  active: boolean;
  iconSize: number;
  compact: boolean;
  onPress: (key: MainTabKey) => void;
}) {
  const anim = useRef(new Animated.Value(active ? 1 : 0)).current;
  const pressScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.spring(anim, {
      toValue: active ? 1 : 0,
      friction: 7,
      tension: 120,
      useNativeDriver: true
    }).start();
  }, [active, anim]);

  const iconScale = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.18]
  });

  const iconLift = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -3]
  });

  const dotScale = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.2, 1]
  });

  const iconColor = active ? COLORS.lime : '#8c94a1';

  return (
    <TouchableOpacity
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      activeOpacity={0.9}
      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
      style={styles.tabBtn}
      onPressIn={() => {
        Animated.spring(pressScale, {
          toValue: 0.9,
          speed: 40,
          useNativeDriver: true
        }).start();
      }}
      onPressOut={() => {
        Animated.spring(pressScale, {
          toValue: 1,
          speed: 30,
          useNativeDriver: true
        }).start();
      }}
      onPress={() => onPress(item.key)}
    >
      <Animated.View
        style={{
          alignItems: 'center',
          transform: [{ scale: pressScale }]
        }}
      >
        <Animated.View
          style={{
            transform: [{ translateY: iconLift }, { scale: iconScale }]
          }}
        >
          {item.renderIcon(iconColor, iconSize, active)}
        </Animated.View>

        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.85}
          style={[
            styles.label,
            compact && { fontSize: 9.5 },
            active && styles.labelActive
          ]}
        >
          {item.label}
        </Text>

        <Animated.View
          style={[
            styles.activeDot,
            {
              opacity: anim,
              transform: [{ scale: dotScale }]
            }
          ]}
        />
      </Animated.View>
    </TouchableOpacity>
  );
});

export const BottomTabs = React.memo(function BottomTabs({
  activeTab,
  onSelect
}: BottomTabsProps) {
  const { gutter, isCompact, contentWidth, isTablet } = useResponsive();
  const iconSize = isCompact ? 19 : 21;

  return (
    <View style={[styles.dockWrapper, { paddingHorizontal: Math.max(gutter - 2, 8) }]}>
      <View
        style={[
          styles.dockBar,
          isTablet && { width: contentWidth - gutter * 2, alignSelf: 'center' }
        ]}
      >
        {TABS.map((t) => (
          <AnimatedTabButton
            key={t.key}
            item={t}
            active={activeTab === t.key}
            iconSize={iconSize}
            compact={isCompact}
            onPress={onSelect}
          />
        ))}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  dockWrapper: {
    backgroundColor: COLORS.bgApp,
    paddingTop: 6,
    paddingBottom: Platform.OS === 'ios' ? 4 : 8
  },
  dockBar: {
    flexDirection: 'row',
    backgroundColor: '#0b0e0c',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.09)',
    paddingHorizontal: 8,
    paddingVertical: 9,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.45,
    shadowRadius: 12,
    elevation: 10
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  label: {
    marginTop: 4,
    fontSize: 10.5,
    fontWeight: '700',
    color: '#8c94a1'
  },
  labelActive: {
    color: COLORS.lime,
    fontWeight: '900'
  },
  activeDot: {
    marginTop: 3,
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: COLORS.lime
  }
});
