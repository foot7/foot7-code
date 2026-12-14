import AsyncStorage from '@react-native-async-storage/async-storage';

const PREFIX = 'foot7:snap:';

export async function readCachedQuery<T>(key: string): Promise<T | undefined> {
  try {
    const raw = await AsyncStorage.getItem(`${PREFIX}${key}`);
    return raw ? (JSON.parse(raw) as T) : undefined;
  } catch {
    return undefined;
  }
}

export async function writeCachedQuery<T>(key: string, data: T): Promise<void> {
  try {
    await AsyncStorage.setItem(`${PREFIX}${key}`, JSON.stringify(data));
  } catch {
    // Non-fatal storage quota error
  }
}

export async function clearAllCachedQueries(): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const snapKeys = keys.filter((k) => k.startsWith(PREFIX));
    if (snapKeys.length > 0) {
      await AsyncStorage.multiRemove(snapKeys);
    }
  } catch {
    // Non-fatal storage cleanup error
  }
}
