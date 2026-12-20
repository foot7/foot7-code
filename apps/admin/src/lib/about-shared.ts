import type { AppAboutSettings } from './types';

export const DEFAULT_APP_ABOUT_SETTINGS: AppAboutSettings = {
  about_title: 'من نحن',
  about_body:
    'منصة FOOT7 الرسمية لمتابعة دوري كرة القدم السباعي في مصر؛ تجمع أخبار الدوري وجدول الترتيب والأندية وسوق انتقالات اللاعبين في مكان واحد.',
  what_we_do_title: 'ماذا نقدم',
  what_we_do_body:
    '• تغطية مستمرة لأخبار ومستجدات دوري FOOT7.\n• متابعة جدول الترتيب والهدافين وصانعي الألعاب.\n• عرض ملفات الأندية واللاعبين وسوق الانتقالات المباشر.',
  whatsapp_phone: '',
  whatsapp_label: 'تواصل عبر واتساب مع الإدارة',
  updated_at: ''
};

/** Normalizes Arabic/Egyptian/international phone inputs into clean wa.me digits. */
export function normalizeWhatsAppDigits(raw?: string | null): string | null {
  if (!raw) return null;
  const digits = raw
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/\D/g, '')
    .replace(/^00/, '');
  if (!digits) return null;
  let intl = digits;
  if (intl.startsWith('0') && intl.length === 11) {
    intl = `2${intl}`;
  } else if (intl.startsWith('1') && intl.length === 10) {
    intl = `20${intl}`;
  }
  return intl.length >= 8 && intl.length <= 16 ? intl : null;
}

export function buildManagementWhatsAppUrl(phone?: string | null): string | null {
  const intl = normalizeWhatsAppDigits(phone);
  if (!intl) return null;
  const msg = 'مرحباً إدارة دوري FOOT7، أرغب في التواصل والاستفسار من خلال التطبيق.';
  return `https://wa.me/${intl}?text=${encodeURIComponent(msg)}`;
}

export function sanitizeAboutSettings(
  input?: Partial<AppAboutSettings> | Record<string, unknown> | null,
  updatedAt?: string | null
): AppAboutSettings {
  const obj = (input ?? {}) as Record<string, unknown>;
  const pickStr = (key: keyof AppAboutSettings, fallback: string) => {
    const raw = typeof obj[key] === 'string' ? obj[key].trim() : '';
    return raw || fallback;
  };
  const rawPhone = typeof obj.whatsapp_phone === 'string' ? obj.whatsapp_phone.trim() : '';

  return {
    about_title: pickStr('about_title', DEFAULT_APP_ABOUT_SETTINGS.about_title),
    about_body: pickStr('about_body', DEFAULT_APP_ABOUT_SETTINGS.about_body),
    what_we_do_title: pickStr('what_we_do_title', DEFAULT_APP_ABOUT_SETTINGS.what_we_do_title),
    what_we_do_body: pickStr('what_we_do_body', DEFAULT_APP_ABOUT_SETTINGS.what_we_do_body),
    whatsapp_phone: rawPhone,
    whatsapp_label: pickStr('whatsapp_label', DEFAULT_APP_ABOUT_SETTINGS.whatsapp_label),
    updated_at:
      (typeof obj.updated_at === 'string' && obj.updated_at) ||
      updatedAt ||
      DEFAULT_APP_ABOUT_SETTINGS.updated_at
  };
}
