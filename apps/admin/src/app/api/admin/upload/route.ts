import { NextResponse } from 'next/server';
import { requireAdminOrResponse } from '@/lib/admin-guard';
import { createServiceSupabaseClient } from '@/lib/supabase';

type UploadBucket = 'club-crests' | 'player-portraits' | 'club-media' | 'news-images';

const BUCKET_RULES: Record<UploadBucket, { maxBytes: number; mimes: Set<string>; labelMax: string }> = {
  'club-crests': {
    maxBytes: 2 * 1024 * 1024,
    mimes: new Set(['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']),
    labelMax: '2 ميجابايت'
  },
  'player-portraits': {
    maxBytes: 3 * 1024 * 1024,
    mimes: new Set(['image/png', 'image/jpeg', 'image/webp']),
    labelMax: '3 ميجابايت'
  },
  'club-media': {
    maxBytes: 5 * 1024 * 1024,
    mimes: new Set(['image/png', 'image/jpeg', 'image/webp']),
    labelMax: '5 ميجابايت'
  },
  'news-images': {
    maxBytes: 5 * 1024 * 1024,
    mimes: new Set(['image/png', 'image/jpeg', 'image/webp']),
    labelMax: '5 ميجابايت'
  }
};

const EXT_BY_MIME: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/svg+xml': 'svg'
};

/**
 * Uploads verified media assets from Admin Dashboard directly to Supabase Storage buckets
 * enforcing exact per-bucket MIME and file size rules.
 */
export async function POST(request: Request) {
  const auth = await requireAdminOrResponse();
  if (auth.errorResponse) return auth.errorResponse;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: 'بيانات الرفع (FormData) غير صالحة' }, { status: 400 });
  }

  const file = form.get('file');
  const bucket = String(form.get('bucket') || '').trim() as UploadBucket;
  const rules = BUCKET_RULES[bucket];

  if (!rules) {
    return NextResponse.json({ error: 'مخزن الصور المحدد غير صالح' }, { status: 400 });
  }
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'يرجى اختيار ملف صورة أولاً' }, { status: 400 });
  }

  const normalizedMime = file.type === 'image/jpg' ? 'image/jpeg' : file.type;
  if (!rules.mimes.has(normalizedMime)) {
    return NextResponse.json(
      {
        error:
          bucket === 'club-crests'
            ? 'صيغة غير مدعومة — المسموح: PNG / JPG / WEBP / SVG'
            : 'صيغة غير مدعومة — المسموح: PNG / JPG / WEBP'
      },
      { status: 400 }
    );
  }
  if (file.size > rules.maxBytes) {
    return NextResponse.json(
      { error: `حجم الصورة يتجاوز الحد الأقصى (${rules.labelMax})` },
      { status: 400 }
    );
  }

  const rawExt = (file.name.split('.').pop() || '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  const ext = rawExt || EXT_BY_MIME[normalizedMime] || 'png';
  const objectPath = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const db = createServiceSupabaseClient();
  const { error: uploadErr } = await db.storage.from(bucket).upload(objectPath, buffer, {
    contentType: normalizedMime,
    cacheControl: '31536000',
    upsert: false
  });

  if (uploadErr) {
    return NextResponse.json({ error: uploadErr.message }, { status: 500 });
  }

  const { data: urlData } = db.storage.from(bucket).getPublicUrl(objectPath);
  return NextResponse.json({ publicUrl: urlData.publicUrl, path: objectPath }, { status: 201 });
}
