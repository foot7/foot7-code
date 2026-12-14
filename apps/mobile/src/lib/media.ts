import type { ImageSourcePropType } from 'react-native';

export const BUNDLED_ASSETS = {
  logoFullDark: require('../../assets/logo-dark-full.png') as ImageSourcePropType,
  logoMarkDark: require('../../assets/logo-dark-mark.png') as ImageSourcePropType,
  heroPitch: require('../../assets/hero-pitch.jpg') as ImageSourcePropType,
  newsPitch: require('../../assets/news-pitch.jpg') as ImageSourcePropType,
  newsAction: require('../../assets/news-action.jpg') as ImageSourcePropType,
  onb1: require('../../assets/onboarding-1.jpg') as ImageSourcePropType,
  onb2: require('../../assets/onboarding-2.jpg') as ImageSourcePropType,
  onb3: require('../../assets/onboarding-3.jpg') as ImageSourcePropType,
  playerP1: require('../../assets/player-p1.jpg') as ImageSourcePropType,
  playerP2: require('../../assets/player-p2.jpg') as ImageSourcePropType,
  playerP3: require('../../assets/player-p3.jpg') as ImageSourcePropType,
  playerP4: require('../../assets/player-p4.jpg') as ImageSourcePropType,
  userAvatar: require('../../assets/user-avatar.jpg') as ImageSourcePropType
};

const RELATIVE_ASSET_MAP: Record<string, ImageSourcePropType> = {
  'assets/logo-dark-full.png': BUNDLED_ASSETS.logoFullDark,
  'assets/logo-dark-mark.png': BUNDLED_ASSETS.logoMarkDark,
  'assets/hero-pitch.jpg': BUNDLED_ASSETS.heroPitch,
  'assets/news-pitch.jpg': BUNDLED_ASSETS.newsPitch,
  'assets/news-action.jpg': BUNDLED_ASSETS.newsAction,
  'assets/onboarding-1.jpg': BUNDLED_ASSETS.onb1,
  'assets/onboarding-2.jpg': BUNDLED_ASSETS.onb2,
  'assets/onboarding-3.jpg': BUNDLED_ASSETS.onb3,
  'assets/player-p1.jpg': BUNDLED_ASSETS.playerP1,
  'assets/player-p2.jpg': BUNDLED_ASSETS.playerP2,
  'assets/player-p3.jpg': BUNDLED_ASSETS.playerP3,
  'assets/player-p4.jpg': BUNDLED_ASSETS.playerP4,
  'assets/user-avatar.jpg': BUNDLED_ASSETS.userAvatar
};

/**
 * Resolves either a remote HTTPS/data URI, a bundled key, or a legacy relative asset path.
 */
export function resolveMediaAsset(
  key?: string | null,
  remoteUrl?: string | null,
  fallbackKey: keyof typeof BUNDLED_ASSETS = 'heroPitch'
): ImageSourcePropType {
  const cleanUrl = remoteUrl?.trim();
  if (cleanUrl) {
    if (/^(https?:\/\/|data:image\/)/i.test(cleanUrl)) {
      return { uri: cleanUrl };
    }
    if (Object.prototype.hasOwnProperty.call(RELATIVE_ASSET_MAP, cleanUrl)) {
      return RELATIVE_ASSET_MAP[cleanUrl];
    }
  }
  const cleanKey = key?.trim();
  if (cleanKey) {
    if (Object.prototype.hasOwnProperty.call(BUNDLED_ASSETS, cleanKey)) {
      return BUNDLED_ASSETS[cleanKey as keyof typeof BUNDLED_ASSETS];
    }
    if (Object.prototype.hasOwnProperty.call(RELATIVE_ASSET_MAP, cleanKey)) {
      return RELATIVE_ASSET_MAP[cleanKey];
    }
  }
  return BUNDLED_ASSETS[fallbackKey];
}

export function resolvePlayerPortrait(key?: string | null, remoteUrl?: string | null): ImageSourcePropType {
  return resolveMediaAsset(key, remoteUrl, 'playerP1');
}
