import React from 'react';
import { Image, StyleSheet, TouchableOpacity, View } from 'react-native';
import { BUNDLED_ASSETS } from '../lib/media';
import { COLORS } from '../theme/colors';
import { useResponsive } from '../theme/responsive';
import { CalendarIcon, ChevronBackIcon } from './SvgIcons';

interface TopHeaderProps {
  showBack?: boolean;
  isMatches?: boolean;
  onBack?: () => void;
  onOpenMatches: () => void;
}

export const TopHeader = React.memo(function TopHeader({
  showBack,
  isMatches,
  onBack,
  onOpenMatches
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
          <TouchableOpacity
            activeOpacity={0.75}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={[styles.iconBtn, isMatches && styles.iconBtnActive]}
            onPress={onOpenMatches}
            accessibilityLabel="المباريات"
          >
            <CalendarIcon size={17} color={isMatches ? COLORS.lime : '#FFFFFF'} />
            <View style={styles.liveDot} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  outer: {
    backgroundColor: COLORS.bgApp,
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
  iconBtnActive: {
    borderColor: COLORS.limeBorder,
    backgroundColor: COLORS.limeSoft
  },
  liveDot: {
    position: 'absolute',
    top: 7,
    end: 7,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.lime
  }
});
