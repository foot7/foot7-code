import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';

export interface ResponsiveMetrics {
  width: number;
  height: number;
  contentWidth: number;
  gutter: number;
  cardGap: number;
  isCompact: boolean;
  isTablet: boolean;
  twoColWidth: number;
  scale: (base: number) => number;
  fontScale: (base: number) => number;
}

const BASE_WIDTH = 390;

/**
 * Computes deterministic, aspect-aware metrics across 320px compact Androids,
 * standard 390-430px phones, and tablet viewports without magic pixel breaks.
 */
export function useResponsive(): ResponsiveMetrics {
  const { width, height } = useWindowDimensions();

  return useMemo(() => {
    const safeWidth = Math.max(width, 320);
    const isCompact = safeWidth < 365;
    const isTablet = safeWidth >= 680;
    const contentWidth = isTablet ? Math.min(safeWidth, 640) : safeWidth;
    const gutter = isCompact ? 12 : isTablet ? 20 : 14;
    const cardGap = isCompact ? 8 : 10;
    const ratio = Math.min(Math.max(contentWidth / BASE_WIDTH, 0.86), 1.18);

    const scale = (base: number) => Math.round(base * ratio);
    const fontScale = (base: number) => Math.round(base * Math.min(Math.max(ratio, 0.9), 1.12));
    const twoColWidth = Math.floor((contentWidth - gutter * 2 - cardGap) / 2);

    return {
      width: safeWidth,
      height,
      contentWidth,
      gutter,
      cardGap,
      isCompact,
      isTablet,
      twoColWidth,
      scale,
      fontScale
    };
  }, [width, height]);
}
