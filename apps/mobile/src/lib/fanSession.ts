import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FanSession } from '../types';

const FAN_SESSION_KEY = 'foot7:fan-session';
const ONBOARDING_SEEN_KEY = 'foot7:onboarding-seen';

export async function readFanSession(): Promise<FanSession | null> {
  try {
    const raw = await AsyncStorage.getItem(FAN_SESSION_KEY);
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
    await AsyncStorage.setItem(FAN_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Storage write error safe no-op
  }
}

export async function clearFanSession(): Promise<void> {
  try {
    await AsyncStorage.removeItem(FAN_SESSION_KEY);
  } catch {
    // Storage delete error safe no-op
  }
}

export async function readOnboardingSeen(): Promise<boolean> {
  try {
    const val = await AsyncStorage.getItem(ONBOARDING_SEEN_KEY);
    return val === '1';
  } catch {
    return false;
  }
}

export async function markOnboardingSeen(): Promise<void> {
  try {
    await AsyncStorage.setItem(ONBOARDING_SEEN_KEY, '1');
  } catch {
    // Storage write error safe no-op
  }
}
