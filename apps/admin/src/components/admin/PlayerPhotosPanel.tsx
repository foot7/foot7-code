'use client';

import { useRef, useState } from 'react';
import { ImagePlus, Link2, Loader2, Trash2 } from 'lucide-react';

interface PlayerPhotosPanelProps {
  photos: string[];
  onChange: (nextPhotos: string[]) => void | Promise<void>;
  busy?: boolean;
  notify: (msg: string) => void;
  title?: string;
  hint?: string;
  maxPhotos?: number;
}

/**
 * Reusable image-gallery upload & URL manager used inside player profiles/editors
 * (especially Transfers players alongside highlight videos) and club creation albums.
 */
export function PlayerPhotosPanel({
  photos,
  onChange,
  busy = false,
  notify,
  title = 'صور ومعرض اللاعب',
  hint = 'ارفع صوراً للاعب من جهازك أو عبر رابط مباشر لتظهر مع الفيديوهات داخل ملف اللاعب في التطبيق.',
  maxPhotos = 12
}: PlayerPhotosPanelProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [photoUrlInput, setPhotoUrlInput] = useState('');
  const [uploading, setUploading] = useState(false);

  async function commitPhotos(next: string[]) {
    const deduped = Array.from(new Set(next.map((u) => u.trim()).filter(Boolean))).slice(0, maxPhotos);
    await onChange(deduped);
  }

  async function handleAddUrl() {
    const cleanUrl = photoUrlInput.trim();
    if (!/^https?:\/\/.+/i.test(cleanUrl)) {
      notify('أدخل رابط صورة صالح يبدأ بـ https:// أو http://');
      return;
    }
    if (photos.includes(cleanUrl)) {
      notify('هذه الصورة مضافة بالفعل');
      return;
    }
    if (photos.length >= maxPhotos) {
      notify(`الحد الأقصى هو ${maxPhotos} صورة`);
      return;
    }
    setPhotoUrlInput('');
    await commitPhotos([...photos, cleanUrl]);
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const remainingSlots = maxPhotos - photos.length;
    if (remainingSlots <= 0) {
      notify(`وصلت للحد الأقصى (${maxPhotos} صورة)`);
      if (fileRef.current) fileRef.current.value = '';
      return;
    }

    const batch = files.slice(0, remainingSlots);
    setUploading(true);
    const uploadedUrls: string[] = [];

    try {
      for (const file of batch) {
        const mime = file.type === 'image/jpg' ? 'image/jpeg' : file.type;
        if (!['image/png', 'image/jpeg', 'image/webp'].includes(mime)) {
          notify(`صيغة "${file.name}" غير مدعومة — المسموح: PNG / JPG / WEBP`);
          continue;
        }
        if (file.size > 10 * 1024 * 1024) {
          notify(`حجم "${file.name}" يتجاوز 10 ميجابايت`);
          continue;
        }

        const form = new FormData();
        form.append('file', file);
        form.append('bucket', 'club-media');
        const res = await fetch('/api/admin/upload', { method: 'POST', body: form });

        if (res.status === 401) {
          notify('انتهت جلسة الأدمن، يتم التحويل لتسجيل الدخول...');
          if (typeof window !== 'undefined') window.location.assign('/login');
          return;
        }

        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.publicUrl) {
          notify(typeof json.error === 'string' ? json.error : `تعذر رفع "${file.name}"`);
          continue;
        }
        uploadedUrls.push(String(json.publicUrl));
      }

      if (uploadedUrls.length > 0) {
        await commitPhotos([...photos, ...uploadedUrls]);
        notify(
          uploadedUrls.length === 1
            ? 'تم رفع الصورة وإضافتها بنجاح'
            : `تم رفع ${uploadedUrls.length} صور بنجاح`
        );
      }
    } catch {
      notify('حدث خطأ أثناء رفع الصور');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  return (
    <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-4 space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <h3 className="text-sm font-black text-white flex items-center gap-2">
            <ImagePlus className="w-4 h-4 text-[#94CB25]" />
            <span>
              {title} ({photos.length})
            </span>
          </h3>
          <p className="text-[11px] text-[#a1a8b0]">{hint}</p>
        </div>
      </div>

      {/* Add photo via upload or URL */}
      <div className="rounded-xl bg-black/70 border border-white/10 p-3.5 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="url"
            dir="ltr"
            value={photoUrlInput}
            onChange={(e) => setPhotoUrlInput(e.target.value)}
            placeholder="https://... رابط صورة مباشر (اختياري)"
            className="flex-1 h-9 rounded-lg bg-[#0b0d0b] border border-white/10 px-3 text-xs text-white outline-none focus:border-[#94CB25]"
          />
          <button
            type="button"
            disabled={busy || uploading || !photoUrlInput.trim()}
            onClick={() => void handleAddUrl()}
            className="h-9 px-3.5 rounded-lg bg-white/10 hover:bg-[#94CB25] hover:text-black disabled:opacity-40 font-black inline-flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0"
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>إضافة رابط</span>
          </button>

          <input
            ref={fileRef}
            type="file"
            multiple
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={handleFileSelect}
          />
          <button
            type="button"
            disabled={busy || uploading || photos.length >= maxPhotos}
            onClick={() => fileRef.current?.click()}
            className="h-9 px-4 rounded-lg bg-[#94CB25] text-black font-black hover:brightness-110 disabled:opacity-45 inline-flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0"
          >
            {uploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ImagePlus className="w-3.5 h-3.5" />
            )}
            <span>{uploading ? 'جاري الرفع...' : 'رفع صور من الجهاز'}</span>
          </button>
        </div>
      </div>

      {/* Uploaded Photos Grid */}
      {photos.length === 0 ? (
        <div className="rounded-xl bg-black/50 border border-white/[0.08] p-5 text-center text-[#a1a8b0]">
          لا توجد صور مضافة بعد — يمكنك رفع صور أو لصق روابط مباشرة
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
          {photos.map((url, idx) => (
            <div
              key={`${url}-${idx}`}
              className="group relative rounded-xl bg-black/80 border border-white/10 overflow-hidden"
            >
              <img
                src={url}
                alt={`صورة ${idx + 1}`}
                loading="lazy"
                className="w-full h-32 object-cover bg-black"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => void commitPhotos(photos.filter((u) => u !== url))}
                aria-label={`حذف صورة ${idx + 1}`}
                title="حذف الصورة"
                className="absolute top-2 left-2 w-7 h-7 rounded-lg bg-black/75 hover:bg-red-500 text-red-400 hover:text-white border border-white/15 flex items-center justify-center transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
