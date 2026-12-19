import React, { useEffect, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
  type ImageSourcePropType
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { COLORS } from '../theme/colors';

interface PhotoLightboxModalProps {
  visible: boolean;
  photos: ImageSourcePropType[];
  initialIndex: number;
  title?: string;
  onClose: () => void;
  onIndexChange?: (idx: number) => void;
}

export function PhotoLightboxModal({
  visible,
  photos,
  initialIndex,
  title = 'ألبوم الصور',
  onClose,
  onIndexChange
}: PhotoLightboxModalProps) {
  const { width, height } = useWindowDimensions();
  const [activeIdx, setActiveIdx] = useState(initialIndex);

  useEffect(() => {
    if (visible) {
      const clamped = Math.max(0, Math.min(initialIndex, Math.max(0, photos.length - 1)));
      setActiveIdx(clamped);
    }
  }, [visible, initialIndex, photos.length]);

  if (!visible || photos.length === 0) return null;

  const safeIdx = Math.max(0, Math.min(activeIdx, photos.length - 1));
  const cardWidth = Math.min(width - 24, 680);
  const stageHeight = Math.min(Math.round(height * 0.56), 460);

  const selectIdx = (next: number) => {
    const wrapped = (next + photos.length) % photos.length;
    setActiveIdx(wrapped);
    onIndexChange?.(wrapped);
  };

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

        <View style={[styles.floatingCard, { width: cardWidth }]}>
          <View style={styles.headerRow}>
            <View style={styles.titleWrap}>
              <Text style={styles.titleText} numberOfLines={1}>
                {title}
              </Text>
              <View style={styles.counterPill}>
                <Text style={styles.counterText}>
                  {safeIdx + 1} / {photos.length}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={onClose}
              hitSlop={10}
              accessibilityLabel="إغلاق العرض"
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

          <View style={[styles.stageBox, { height: stageHeight }]}>
            <Image
              source={photos[safeIdx]}
              style={styles.stageImg}
              resizeMode="contain"
              fadeDuration={80}
            />

            {photos.length > 1 ? (
              <>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => selectIdx(safeIdx - 1)}
                  hitSlop={8}
                  style={[styles.navArrowBtn, styles.navArrowStart]}
                  accessibilityLabel="الصورة السابقة"
                >
                  <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                    <Path
                      d="m9 6 6 6-6 6"
                      stroke="#FFFFFF"
                      strokeWidth={2.2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </Svg>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => selectIdx(safeIdx + 1)}
                  hitSlop={8}
                  style={[styles.navArrowBtn, styles.navArrowEnd]}
                  accessibilityLabel="الصورة التالية"
                >
                  <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                    <Path
                      d="m15 6-6 6 6 6"
                      stroke="#FFFFFF"
                      strokeWidth={2.2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </Svg>
                </TouchableOpacity>
              </>
            ) : null}
          </View>

          {photos.length > 1 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.thumbsRow}
            >
              {photos.map((src, idx) => (
                <TouchableOpacity
                  key={idx}
                  activeOpacity={0.85}
                  onPress={() => selectIdx(idx)}
                  style={[styles.thumbBtn, idx === safeIdx && styles.thumbBtnActive]}
                >
                  <Image source={src} style={styles.thumbImg} resizeMode="cover" />
                </TouchableOpacity>
              ))}
            </ScrollView>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.88)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12
  },
  floatingCard: {
    backgroundColor: '#090d0a',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    borderRadius: 20,
    padding: 12,
    gap: 10
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10
  },
  titleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  titleText: {
    flexShrink: 1,
    fontSize: 13.5,
    fontWeight: '900',
    color: COLORS.textMain
  },
  counterPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(148, 203, 37, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(148, 203, 37, 0.34)'
  },
  counterText: {
    fontSize: 10.5,
    fontWeight: '900',
    color: COLORS.lime
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  stageBox: {
    width: '100%',
    borderRadius: 14,
    backgroundColor: '#040605',
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative'
  },
  stageImg: {
    width: '100%',
    height: '100%'
  },
  navArrowBtn: {
    position: 'absolute',
    top: '50%',
    marginTop: -18,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0, 0, 0, 0.62)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  navArrowStart: { start: 8 },
  navArrowEnd: { end: 8 },
  thumbsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 2
  },
  thumbBtn: {
    width: 68,
    height: 44,
    borderRadius: 9,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: COLORS.bgSurface2
  },
  thumbBtnActive: {
    borderColor: COLORS.lime
  },
  thumbImg: {
    width: '100%',
    height: '100%'
  }
});
