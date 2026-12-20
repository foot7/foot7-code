import type { SupabaseClient } from '@supabase/supabase-js';
import {
  DEFAULT_APP_ABOUT_SETTINGS,
  buildManagementWhatsAppUrl,
  normalizeWhatsAppDigits,
  sanitizeAboutSettings
} from './about-shared';
import {
  createPublicSupabaseClient,
  createServiceSupabaseClient,
  hasServiceSupabaseEnv,
  hasSupabaseEnv
} from './supabase';
import type { AppAboutSettings } from './types';

export {
  DEFAULT_APP_ABOUT_SETTINGS,
  buildManagementWhatsAppUrl,
  normalizeWhatsAppDigits,
  sanitizeAboutSettings
};

const ABOUT_CONFIG_BUCKET = 'app-config';
const ABOUT_CONFIG_PATH = 'about.json';

let demoAboutStore: AppAboutSettings = { ...DEFAULT_APP_ABOUT_SETTINGS };

function isMissingAboutTableError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    /app_settings/i.test(err.message ?? '')
  );
}

async function readFromStorage(service: SupabaseClient): Promise<AppAboutSettings | null> {
  try {
    const { data, error } = await service.storage
      .from(ABOUT_CONFIG_BUCKET)
      .download(ABOUT_CONFIG_PATH);
    if (error || !data) return null;
    const text = await data.text();
    const parsed = JSON.parse(text) as Partial<AppAboutSettings>;
    return sanitizeAboutSettings(parsed);
  } catch {
    return null;
  }
}

async function writeToStorage(service: SupabaseClient, settings: AppAboutSettings): Promise<void> {
  const { data: buckets } = await service.storage.listBuckets();
  const hasBucket = (buckets ?? []).some((b) => b.id === ABOUT_CONFIG_BUCKET);
  if (!hasBucket) {
    const { error: createErr } = await service.storage.createBucket(ABOUT_CONFIG_BUCKET, {
      public: false,
      fileSizeLimit: 256 * 1024,
      allowedMimeTypes: ['application/json']
    });
    if (createErr && !createErr.message.toLowerCase().includes('already exists')) {
      throw new Error(createErr.message);
    }
  }

  const payload = Buffer.from(JSON.stringify(settings, null, 2), 'utf8');
  const { error: uploadErr } = await service.storage
    .from(ABOUT_CONFIG_BUCKET)
    .upload(ABOUT_CONFIG_PATH, payload, {
      contentType: 'application/json',
      cacheControl: '0',
      upsert: true
    });
  if (uploadErr) {
    throw new Error(uploadErr.message);
  }
}

/**
 * Loads "About Us / What We Do / Management WhatsApp" settings.
 * Prefers `public.app_settings` table and seamlessly falls back to private Supabase Storage
 * (`app-config/about.json`) so Admin updates persist even before manual SQL migration.
 */
export async function getAppAboutSettings(): Promise<AppAboutSettings> {
  if (!hasSupabaseEnv()) {
    return demoAboutStore;
  }

  const service = hasServiceSupabaseEnv() ? createServiceSupabaseClient() : null;
  const db = service ?? createPublicSupabaseClient();

  const { data, error } = await db
    .from('app_settings')
    .select('value, updated_at')
    .eq('id', 'about')
    .maybeSingle();

  if (!error) {
    if (data?.value) {
      return sanitizeAboutSettings(
        data.value as Record<string, unknown>,
        typeof data.updated_at === 'string' ? data.updated_at : undefined
      );
    }
    if (service) {
      const fromStorage = await readFromStorage(service);
      if (fromStorage) return fromStorage;
    }
    return { ...DEFAULT_APP_ABOUT_SETTINGS };
  }

  if (isMissingAboutTableError(error) && service) {
    const fromStorage = await readFromStorage(service);
    return fromStorage ?? { ...DEFAULT_APP_ABOUT_SETTINGS };
  }

  if (service) {
    const fromStorage = await readFromStorage(service);
    if (fromStorage) return fromStorage;
  }

  return { ...DEFAULT_APP_ABOUT_SETTINGS };
}

export async function saveAppAboutSettings(
  nextInput: Omit<AppAboutSettings, 'updated_at'>
): Promise<AppAboutSettings> {
  const nowIso = new Date().toISOString();
  const clean = sanitizeAboutSettings({ ...nextInput, updated_at: nowIso }, nowIso);

  if (!hasSupabaseEnv() || !hasServiceSupabaseEnv()) {
    demoAboutStore = clean;
    return clean;
  }

  const service = createServiceSupabaseClient();
  const { error } = await service.from('app_settings').upsert({
    id: 'about',
    value: clean,
    updated_at: nowIso
  });

  if (!error) {
    return clean;
  }

  if (isMissingAboutTableError(error)) {
    await writeToStorage(service, clean);
    return clean;
  }

  throw new Error(error.message);
}
