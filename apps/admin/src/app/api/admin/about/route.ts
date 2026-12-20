import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  getAppAboutSettings,
  normalizeWhatsAppDigits,
  saveAppAboutSettings
} from '@/lib/about-settings';
import { parseJsonBody, requireAdminOrResponse } from '@/lib/admin-guard';
import { invalidateAllLeagueCaches } from '@/lib/cache';

const ABOUT_ROLES = ['super_admin', 'admin', 'editor'] as const;

const AboutSettingsSchema = z.object({
  about_title: z.string().trim().min(2, 'عنوان «من نحن» مطلوب').max(80),
  about_body: z.string().trim().min(5, 'نص «من نحن» يجب ألا يقل عن 5 أحرف').max(1200),
  what_we_do_title: z.string().trim().min(2, 'عنوان «ماذا نقدم» مطلوب').max(80),
  what_we_do_body: z.string().trim().min(5, 'نص «ماذا نقدم» يجب ألا يقل عن 5 أحرف').max(1500),
  whatsapp_phone: z
    .string()
    .trim()
    .max(24, 'رقم الواتساب طويل جداً')
    .default('')
    .refine(
      (val) => !val || Boolean(normalizeWhatsAppDigits(val)),
      'أدخل رقم واتساب صحيحاً (مثال: 01012345678 أو +201012345678)'
    ),
  whatsapp_label: z.string().trim().min(2, 'نص زر الواتساب مطلوب').max(60)
});

export async function GET() {
  const auth = await requireAdminOrResponse({ allowedRoles: [...ABOUT_ROLES] });
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const about = await getAppAboutSettings();
    return NextResponse.json({ about });
  } catch (err) {
    console.error('[api/admin/about GET]', err);
    return NextResponse.json({ error: 'تعذر تحميل إعدادات التطبيق' }, { status: 500 });
  }
}

async function handleSave(request: Request) {
  const auth = await requireAdminOrResponse({ allowedRoles: [...ABOUT_ROLES] });
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = await parseJsonBody(request, AboutSettingsSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  try {
    const about = await saveAppAboutSettings(parsed.data);
    await invalidateAllLeagueCaches(['snap:about', 'snap:home'], ['about']);
    return NextResponse.json({ about });
  } catch (err) {
    console.error('[api/admin/about SAVE]', err);
    return NextResponse.json({ error: 'تعذر حفظ إعدادات عن التطبيق والتواصل' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  return handleSave(request);
}

export async function PATCH(request: Request) {
  return handleSave(request);
}
