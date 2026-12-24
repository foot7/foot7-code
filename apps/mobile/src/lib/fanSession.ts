import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import type { FanSession, FanUser } from '../types';

const LEGACY_FAN_SESSION_KEY = 'foot7:fan-session';
const ACCESS_TOKEN_KEY = 'foot7.fan.access_token';
const REFRESH_TOKEN_KEY = 'foot7.fan.refresh_token';
const FAN_PROFILE_KEY = 'foot7.fan.profile';

const SECURE_STORE_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY
};

let secureStoreAvailablePromise: Promise<boolean> | null = null;

function isSecureStoreAvailable(): Promise<boolean> {
  if (!secureStoreAvailablePromise) {
    secureStoreAvailablePromise = SecureStore.isAvailableAsync().catch(() => false);
  }
  return secureStoreAvailablePromise;
}

async function persistSecureSession(session: FanSession): Promise<void> {
  const ops: Promise<void>[] = [
    SecureStore.setItemAsync(ACCESS_TOKEN_KEY, session.accessToken, SECURE_STORE_OPTIONS),
    SecureStore.setItemAsync(FAN_PROFILE_KEY, JSON.stringify(session.fan), SECURE_STORE_OPTIONS)
  ];
  if (session.refreshToken) {
    ops.push(
      SecureStore.setItemAsync(REFRESH_TOKEN_KEY, session.refreshToken, SECURE_STORE_OPTIONS)
    );
  } else {
    ops.push(SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY));
  }
  await Promise.all(ops);
}

/**
 * Reads the Fan session from hardware-backed encrypted storage (`expo-secure-store`),
 * transparently migrating & purging any legacy plaintext AsyncStorage session once.
 */
export async function readFanSession(): Promise<FanSession | null> {
  try {
    if (await isSecureStoreAvailable()) {
      const [accessToken, refreshToken, fanRaw] = await Promise.all([
        SecureStore.getItemAsync(ACCESS_TOKEN_KEY),
        SecureStore.getItemAsync(REFRESH_TOKEN_KEY),
        SecureStore.getItemAsync(FAN_PROFILE_KEY)
      ]);
      if (accessToken && fanRaw) {
        const fan = JSON.parse(fanRaw) as Partial<FanUser>;
        if (fan?.id && fan?.email) {
          return {
            fan: fan as FanUser,
            accessToken,
            ...(refreshToken ? { refreshToken } : {})
          };
        }
      }

      // One-time migration from legacy AsyncStorage key, then delete plaintext copy
      const legacyRaw = await AsyncStorage.getItem(LEGACY_FAN_SESSION_KEY);
      if (legacyRaw) {
        const parsed = JSON.parse(legacyRaw) as Partial<FanSession>;
        if (parsed?.fan?.id && parsed?.fan?.email && parsed?.accessToken) {
          const migrated: FanSession = {
            fan: parsed.fan,
            accessToken: parsed.accessToken,
            ...(parsed.refreshToken ? { refreshToken: parsed.refreshToken } : {})
          };
          await persistSecureSession(migrated);
          await AsyncStorage.removeItem(LEGACY_FAN_SESSION_KEY);
          return migrated;
        }
        await AsyncStorage.removeItem(LEGACY_FAN_SESSION_KEY);
      }
      return null;
    }

    // Fallback strictly for environments without native SecureStore (e.g. web preview)
    const raw = await AsyncStorage.getItem(LEGACY_FAN_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FanSession>;
    if (parsed?.fan?.id && parsed?.fan?.email && parsed?.accessToken) {
      return parsed as FanSession;
    }
    return null;
  } catch {
    return null;
  }
}

export async function writeFanSession(session: FanSession): Promise<void> {
  try {
    if (await isSecureStoreAvailable()) {
      await persistSecureSession(session);
      await AsyncStorage.removeItem(LEGACY_FAN_SESSION_KEY);
      return;
    }
    await AsyncStorage.setItem(LEGACY_FAN_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Storage write error safe no-op
  }
}

export async function clearFanSession(): Promise<void> {
  try {
    await Promise.all([
      AsyncStorage.removeItem(LEGACY_FAN_SESSION_KEY),
      (await isSecureStoreAvailable())
        ? Promise.all([
            SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY),
            SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
            SecureStore.deleteItemAsync(FAN_PROFILE_KEY)
          ])
        : Promise.resolve()
    ]);
  } catch {
    // Storage delete error safe no-op
  }
}
