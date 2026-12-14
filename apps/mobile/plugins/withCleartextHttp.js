const fs = require('fs');
const path = require('path');
const {
  AndroidConfig,
  withAndroidColors,
  withAndroidManifest,
  withAndroidStyles,
  withDangerousMod
} = require('expo/config-plugins');

const DENSITIES = ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi'];

const SPLASH_LAYER_XML = `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
  <item android:drawable="@color/activityBackground" />
  <item>
    <bitmap
      android:gravity="center"
      android:src="@drawable/splashscreen_logo" />
  </item>
</layer-list>
`;

function resolveApiBaseUrl(projectRoot) {
  const fromEnv = process.env.EXPO_PUBLIC_API_BASE_URL;
  if (fromEnv && fromEnv.trim()) return fromEnv.trim();

  const envPath = path.join(projectRoot, '.env');
  if (fs.existsSync(envPath)) {
    const raw = fs.readFileSync(envPath, 'utf8');
    const match = raw.match(/^\s*EXPO_PUBLIC_API_BASE_URL\s*=\s*(.+)\s*$/m);
    if (match && match[1]) {
      return match[1].trim().replace(/^['"]|['"]$/g, '');
    }
  }
  return '';
}

/**
 * Configures Android for FOOT7 League:
 * 1) Disables cleartext HTTP in HTTPS production builds (`android:usesCleartextTraffic="false"`),
 *    enabling it only when `EXPO_PUBLIC_API_BASE_URL` explicitly targets `http://`.
 * 2) Enforces pure dark native splash background + crisp FOOT7 dark logo.
 */
module.exports = function withCleartextHttp(config) {
  config = withAndroidManifest(config, (mod) => {
    const app = mod.modResults?.manifest?.application?.[0];
    if (app && app.$) {
      const apiBaseUrl = resolveApiBaseUrl(mod.modRequest.projectRoot);
      const allowCleartext = /^http:\/\//i.test(apiBaseUrl);
      app.$['android:usesCleartextTraffic'] = allowCleartext ? 'true' : 'false';
    }
    return mod;
  });

  config = withAndroidColors(config, (mod) => {
    mod.modResults = AndroidConfig.Colors.assignColorValue(mod.modResults, {
      name: 'splashscreen_background',
      value: '#000000'
    });
    mod.modResults = AndroidConfig.Colors.assignColorValue(mod.modResults, {
      name: 'activityBackground',
      value: '#000000'
    });
    mod.modResults = AndroidConfig.Colors.assignColorValue(mod.modResults, {
      name: 'colorPrimary',
      value: '#94CB25'
    });
    return mod;
  });

  config = withAndroidStyles(config, (mod) => {
    const styles = mod.modResults?.resources?.style;
    if (Array.isArray(styles)) {
      const splashStyle = styles.find((s) => s?.$?.name === 'Theme.App.SplashScreen');
      if (splashStyle && Array.isArray(splashStyle.item)) {
        const bgItem = splashStyle.item.find(
          (item) => item?.$?.name === 'android:windowBackground'
        );
        if (bgItem) {
          bgItem._ = '@drawable/splash_screen';
        } else {
          splashStyle.item.push({
            $: { name: 'android:windowBackground' },
            _: '@drawable/splash_screen'
          });
        }
      }
    }
    return mod;
  });

  config = withDangerousMod(config, [
    'android',
    async (mod) => {
      const resDir = path.join(mod.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res');
      const drawableDir = path.join(resDir, 'drawable');
      fs.mkdirSync(drawableDir, { recursive: true });
      fs.writeFileSync(path.join(drawableDir, 'splash_screen.xml'), SPLASH_LAYER_XML, 'utf8');

      for (const density of DENSITIES) {
        const srcPng = path.join(__dirname, 'splash', `drawable-${density}`, 'splashscreen_logo.png');
        const dstDir = path.join(resDir, `drawable-${density}`);
        if (fs.existsSync(srcPng)) {
          fs.mkdirSync(dstDir, { recursive: true });
          fs.copyFileSync(srcPng, path.join(dstDir, 'splashscreen_logo.png'));
        }
      }
      return mod;
    }
  ]);

  return config;
};
