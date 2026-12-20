import React from 'react';
import { Image, StyleSheet, TouchableOpacity, View } from 'react-native';
import { BUNDLED_ASSETS } from '../lib/media';
import { COLORS } from '../theme/colors';
import { useResponsive } from '../theme/responsive';
import { ChevronBackIcon, ExclamationIcon } from './SvgIcons';

interface TopHeaderProps {
  showBack?: boolean;
  onBack?: () => void;
  onOpenAbout?: () => void;
}

export const TopHeader = React.memo(function TopHeader({
  showBack,
  onBack,
  onOpenAbout
}: TopHeaderProps) {
  const { gutter, scale, contentWidth, isTablet } = useResponsive();

  return (
    <View style={styles.outer}>
      <View
        style={[
          styles.container,
          { paddingHorizontal: gutter },
          isTablet && { width: contentWidth, alignSelf: 'center' }
        ]}
      >
        <View style={styles.slot}>
          {showBack ? (
            <TouchableOpacity
              activeOpacity={0.75}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={styles.iconBtn}
              onPress={onBack}
              accessibilityLabel="رجوع"
            >
              <ChevronBackIcon size={18} />
            </TouchableOpacity>
          ) : null}
        </View>

        <View style={styles.center}>
          <Image
            source={BUNDLED_ASSETS.logoMarkDark}
            style={{ width: scale(132), height: scale(28) }}
            resizeMode="contain"
          />
        </View>

        <View style={styles.slot}>
          {onOpenAbout ? (
            <TouchableOpacity
              activeOpacity={0.75}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={[styles.iconBtn, styles.aboutBtn]}
              onPress={onOpenAbout}
              accessibilityLabel="من نحن والتواصل مع الإدارة"
            >
              <ExclamationIcon size={17} color={COLORS.lime} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  outer: {
    backgroundColor: 'rgba(0, 0, 0, 0.92)',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle
  },
  container: {
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  slot: {
    width: 40,
    alignItems: 'center',
    justifyContent: 'center'
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.bgSurface2,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center'
  },
  aboutBtn: {
    borderColor: 'rgba(148, 203, 37, 0.36)',
    backgroundColor: 'rgba(148, 203, 37, 0.08)'
  }
});
