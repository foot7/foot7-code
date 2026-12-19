import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { requireAdminOrResponse } from '@/lib/admin-guard';
import { checkRateLimit } from '@/lib/ratelimit';
import { createServiceSupabaseClient } from '@/lib/supabase';

type UploadBucket = 'club-crests' | 'player-portraits' | 'club-media' | 'news-images';
const UPLOAD_ROLES = ['super_admin', 'admin', 'editor'] as const;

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
    maxBytes: 10 * 1024 * 1024,
    mimes: new Set(['image/png', 'image/jpeg', 'image/webp', 'video/mp4']),
    labelMax: '10 ميجابايت'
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
  'image/svg+xml': 'svg',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov'
};

const ALLOWED_VIDEO_MIMES = new Set(['video/mp4', 'video/webm', 'video/quicktime']);
const MAX_VIDEO_BYTES = 25 * 1024 * 1024;
const SVG_UNSAFE_PATTERN =
  /<\s*(?:script|foreignobject|iframe|object|embed|applet|meta|base)\b|<!ENTITY\b|\bon[a-z]+\s*=|(?:javascript|vbscript):|data\s*:\s*text\/html/i;

function verifyUploadBuffer(buffer: Buffer, mime: string): string | null {
  if (buffer.length === 0) return 'الملف فارغ ولا يمكن رفعه';
  if (mime === 'image/png') {
    const isPng =
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a;
    return isPng ? null : 'محتوى الملف لا يطابق صيغة PNG الصالحة';
  }
  if (mime === 'image/jpeg') {
    const isJpg = buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    return isJpg ? null : 'محتوى الملف لا يطابق صيغة JPEG الصالحة';
  }
  if (mime === 'image/webp') {
    const isWebp =
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP';
    return isWebp ? null : 'محتوى الملف لا يطابق صيغة WEBP الصالحة';
  }
  if (mime === 'video/mp4') {
    const isMp4 = buffer.length >= 12 && buffer.subarray(4, 8).toString('ascii') === 'ftyp';
    return isMp4 ? null : 'محتوى الملف لا يطابق صيغة MP4 الصالحة';
  }
  if (mime === 'image/svg+xml') {
    const svgText = buffer.toString('utf8');
    if (!/<svg[\s>]/i.test(svgText)) {
      return 'ملف SVG غير صالح';
    }
    if (SVG_UNSAFE_PATTERN.test(svgText)) {
      return 'تم رفض ملف SVG لاحتوائه على أكواد غير آمنة';
    }
    return null;
  }
  return 'نوع الملف غير مدعوم';
}

/**
 * Handles both direct image uploads via FormData and signed direct-to-Storage
 * upload URLs for larger player highlight videos (bypassing Vercel 4.5MB limit).
 */
export async function POST(request: Request) {
  const auth = await requireAdminOrResponse({ allowedRoles: [...UPLOAD_ROLES] });
  if (auth.errorResponse) return auth.errorResponse;

  const { allowed } = await checkRateLimit(`admin-upload:${auth.admin.userId}`, 30, 60);
  if (!allowed) {
    return NextResponse.json(
      { error: 'عدد محاولات رفع الملفات كبير جداً، انتظر قليلاً ثم أعد المحاولة' },
      { status: 429 }
    );
  }

  const contentTypeHeader = request.headers.get('content-type') || '';

  if (contentTypeHeader.includes('application/json')) {
    let body: { mode?: string; fileName?: string; contentType?: string; size?: number };
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return NextResponse.json({ error: 'صيغة JSON غير صالحة' }, { status: 400 });
    }

    if (body.mode !== 'signed_video') {
      return NextResponse.json({ error: 'وضع الرفع غير معروف' }, { status: 400 });
    }

    const rawMime = String(body.contentType || 'video/mp4').trim().toLowerCase();
    const fileSize = Number(body.size || 0);
    if (!ALLOWED_VIDEO_MIMES.has(rawMime)) {
      return NextResponse.json(
        { error: 'صيغة الفيديو غير مدعومة — المسموح: MP4 / WEBM / MOV' },
        { status: 400 }
      );
    }
    if (!Number.isFinite(fileSize) || fileSize <= 0 || fileSize > MAX_VIDEO_BYTES) {
      return NextResponse.json(
        { error: 'حجم الفيديو يجب أن يكون بين 1 بايت و 25 ميجابايت' },
        { status: 400 }
      );
    }

    const ext = EXT_BY_MIME[rawMime] || 'mp4';
    const objectPath = `videos/${Date.now()}-${crypto.randomUUID().slice(0, 12)}.${ext}`;

    const db = createServiceSupabaseClient();

    // Try dedicated 25MB bucket first; gracefully fall back to pre-seeded club-media (10MB MP4)
    let targetBucket = 'player-videos';
    const { data: existingBuckets } = await db.storage.listBuckets();
    const hasPlayerVideos = (existingBuckets ?? []).some((b) => b.id === 'player-videos');

    if (!hasPlayerVideos) {
      const { error: createBucketErr } = await db.storage.createBucket('player-videos', {
        public: true,
        fileSizeLimit: MAX_VIDEO_BYTES,
        allowedMimeTypes: Array.from(ALLOWED_VIDEO_MIMES)
      });
      if (createBucketErr && !createBucketErr.message.toLowerCase().includes('already exists')) {
        if (rawMime === 'video/mp4' && fileSize <= 10 * 1024 * 1024) {
          targetBucket = 'club-media';
        } else {
          console.error('[upload/createBucket]', createBucketErr.message);
          return NextResponse.json({ error: 'تعذر تهيئة مخزن الفيديو' }, { status: 500 });
        }
      }
    }

    let signedRes = await db.storage.from(targetBucket).createSignedUploadUrl(objectPath);
    if ((signedRes.error || !signedRes.data) && targetBucket === 'player-videos' && rawMime === 'video/mp4') {
      targetBucket = 'club-media';
      signedRes = await db.storage.from(targetBucket).createSignedUploadUrl(objectPath);
    }

    if (signedRes.error || !signedRes.data) {
      return NextResponse.json(
        { error: signedRes.error?.message || 'تعذر إنشاء رابط رفع الفيديو' },
        { status: 500 }
      );
    }

    const { data: urlData } = db.storage.from(targetBucket).getPublicUrl(objectPath);
    return NextResponse.json(
      {
        signedUrl: signedRes.data.signedUrl,
        token: signedRes.data.token,
        path: objectPath,
        bucket: targetBucket,
        publicUrl: urlData.publicUrl
      },
      { status: 201 }
    );
  }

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
    return NextResponse.json({ error: 'مخزن الوسائط المحدد غير صالح' }, { status: 400 });
  }
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'يرجى اختيار ملف أولاً' }, { status: 400 });
  }

  const normalizedMime = file.type === 'image/jpg' ? 'image/jpeg' : file.type;
  if (!rules.mimes.has(normalizedMime)) {
    return NextResponse.json(
      {
        error:
          bucket === 'club-crests'
            ? 'صيغة غير مدعومة — المسموح: PNG / JPG / WEBP / SVG'
            : bucket === 'club-media'
            ? 'صيغة غير مدعومة — المسموح: PNG / JPG / WEBP / MP4'
            : 'صيغة غير مدعومة — المسموح: PNG / JPG / WEBP'
      },
      { status: 400 }
    );
  }
  if (file.size > rules.maxBytes) {
    return NextResponse.json(
      { error: `حجم الملف يتجاوز الحد الأقصى (${rules.labelMax})` },
      { status: 400 }
    );
  }

  const ext = EXT_BY_MIME[normalizedMime] || 'png';
  const objectPath = `${Date.now()}-${crypto.randomUUID().slice(0, 12)}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const magicError = verifyUploadBuffer(buffer, normalizedMime);
  if (magicError) {
    return NextResponse.json({ error: magicError }, { status: 400 });
  }

  const db = createServiceSupabaseClient();
  const { error: uploadErr } = await db.storage.from(bucket).upload(objectPath, buffer, {
    contentType: normalizedMime,
    cacheControl: '31536000',
    upsert: false
  });

  if (uploadErr) {
    console.error('[upload/storage]', uploadErr.message);
    return NextResponse.json({ error: 'تعذر رفع الملف إلى مخزن الوسائط' }, { status: 500 });
  }

  const { data: urlData } = db.storage.from(bucket).getPublicUrl(objectPath);
  return NextResponse.json({ publicUrl: urlData.publicUrl, path: objectPath }, { status: 201 });
}
