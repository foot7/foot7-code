const fs = require('fs');
const path = require('path');
const {
  AndroidConfig,
  withAndroidColors,
  withAndroidManifest,
  withAndroidStyles,
  withAppBuildGradle,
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
 * 2) Enforces `android:allowBackup="false"` and strips `SYSTEM_ALERT_WINDOW` from release manifests.
 * 3) Enforces fail-closed release signing configuration (`FOOT7_UPLOAD_*` or `keystore.properties`).
 * 4) Enforces pure dark native splash background + crisp FOOT7 dark logo.
 */
module.exports = function withCleartextHttp(config) {
  config = withAndroidManifest(config, (mod) => {
    const manifest = mod.modResults?.manifest;
    if (Array.isArray(manifest?.['uses-permission'])) {
      manifest['uses-permission'] = manifest['uses-permission'].filter(
        (perm) => perm?.$?.['android:name'] !== 'android.permission.SYSTEM_ALERT_WINDOW'
      );
    }
    const app = manifest?.application?.[0];
    if (app && app.$) {
      const apiBaseUrl = resolveApiBaseUrl(mod.modRequest.projectRoot);
      const allowCleartext = /^http:\/\//i.test(apiBaseUrl);
      app.$['android:usesCleartextTraffic'] = allowCleartext ? 'true' : 'false';
      app.$['android:allowBackup'] = 'false';
    }
    return mod;
  });

  config = withAppBuildGradle(config, (mod) => {
    let contents = mod.modResults.contents;
    if (!contents.includes('FOOT7_UPLOAD_STORE_FILE')) {
      const signingVars = `def releaseKeystoreProps = new Properties()
def releaseKeystoreFile = rootProject.file("keystore.properties")
if (releaseKeystoreFile.exists()) {
    releaseKeystoreFile.withInputStream { releaseKeystoreProps.load(it) }
}

def releaseStoreFilePath = System.getenv("FOOT7_UPLOAD_STORE_FILE") ?: findProperty("FOOT7_UPLOAD_STORE_FILE") ?: releaseKeystoreProps.getProperty("storeFile")
def releaseStorePassword = System.getenv("FOOT7_UPLOAD_STORE_PASSWORD") ?: findProperty("FOOT7_UPLOAD_STORE_PASSWORD") ?: releaseKeystoreProps.getProperty("storePassword")
def releaseKeyAlias = System.getenv("FOOT7_UPLOAD_KEY_ALIAS") ?: findProperty("FOOT7_UPLOAD_KEY_ALIAS") ?: releaseKeystoreProps.getProperty("keyAlias")
def releaseKeyPassword = System.getenv("FOOT7_UPLOAD_KEY_PASSWORD") ?: findProperty("FOOT7_UPLOAD_KEY_PASSWORD") ?: releaseKeystoreProps.getProperty("keyPassword")
def hasReleaseKeystore = Boolean.valueOf(
    releaseStoreFilePath && releaseStorePassword && releaseKeyAlias && releaseKeyPassword
)
def allowDebugReleaseSigning = (findProperty("foot7.allowDebugReleaseSigning") ?: System.getenv("FOOT7_ALLOW_DEBUG_RELEASE_SIGNING") ?: "false").toBoolean()

android {`;

      contents = contents.replace('android {', signingVars);
      contents = contents.replace(
        /signingConfigs\s*\{\s*debug\s*\{[\s\S]*?\}\s*\}/,
        `signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
        release {
            if (hasReleaseKeystore) {
                def resolvedStoreFile = file(releaseStoreFilePath)
                storeFile resolvedStoreFile.exists() ? resolvedStoreFile : rootProject.file(releaseStoreFilePath)
                storePassword releaseStorePassword
                keyAlias releaseKeyAlias
                keyPassword releaseKeyPassword
            }
        }
    }`
      );
      contents = contents.replace(
        /(release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/,
        `$1if (hasReleaseKeystore) {
                signingConfig signingConfigs.release
            } else if (allowDebugReleaseSigning) {
                signingConfig signingConfigs.debug
            } else {
                gradle.taskGraph.whenReady { taskGraph ->
                    if (taskGraph.allTasks.any { it.name.toLowerCase().contains("release") }) {
                        throw new GradleException(
                            "Release signing keystore is not configured. Create android/keystore.properties or set FOOT7_UPLOAD_* env vars (or pass -Pfoot7.allowDebugReleaseSigning=true for local QA only)."
                        )
                    }
                }
            }`
      );
      mod.modResults.contents = contents;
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
