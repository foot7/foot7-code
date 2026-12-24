'use client';

import { useRef, useState } from 'react';
import { ExternalLink, Film, Link2, Loader2, Play, Plus, Trash2, Upload } from 'lucide-react';
import type { PlayerVideoItem } from '@/lib/types';

export function extractYouTubeVideoId(url: string): string | null {
  try {
    const parsed = new URL(url.trim());
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      return parsed.pathname.split('/').filter(Boolean)[0] || null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (parsed.pathname === '/watch') return parsed.searchParams.get('v');
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live') {
        return parts[1] || null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function isDirectVideoUrl(url: string): boolean {
  const lower = url.toLowerCase();
  return (
    /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(lower) ||
    lower.includes('/storage/v1/object/public/player-videos/') ||
    lower.includes('/storage/v1/object/public/club-media/')
  );
}

interface PlayerVideosPanelProps {
  videos: PlayerVideoItem[];
  onChange: (nextVideos: PlayerVideoItem[]) => void | Promise<void>;
  busy?: boolean;
  notify: (msg: string) => void;
  title?: string;
  hint?: string;
  emptyMessage?: string;
  defaultItemPrefix?: string;
}

export function PlayerVideosPanel({
  videos,
  onChange,
  busy = false,
  notify,
  title = 'فيديوهات ومهارات اللاعب',
  hint = 'أضف مقاطع فيديو من يوتيوب أو ارفع ملف MP4 مباشر ليظهر داخل ملف اللاعب (Profile) في التطبيق.',
  emptyMessage = 'لا توجد فيديوهات مضافة لهذا اللاعب بعد.',
  defaultItemPrefix = 'فيديو مهارات'
}: PlayerVideosPanelProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [videoTitle, setVideoTitle] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [uploading, setUploading] = useState(false);

  async function commitVideos(next: PlayerVideoItem[]) {
    await onChange(next);
  }

  async function handleAddLink() {
    const cleanUrl = videoUrl.trim();
    if (!/^https?:\/\/.+/i.test(cleanUrl)) {
      notify('أدخل رابط فيديو صالح يبدأ بـ https:// أو http://');
      return;
    }
    const cleanTitle = videoTitle.trim() || `${defaultItemPrefix} #${videos.length + 1}`;
    const item: PlayerVideoItem = {
      id: `v-${Date.now()}`,
      title: cleanTitle,
      url: cleanUrl
    };
    setVideoTitle('');
    setVideoUrl('');
    await commitVideos([...videos, item]);
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const mime = file.type || 'video/mp4';
    if (!['video/mp4', 'video/webm', 'video/quicktime'].includes(mime)) {
      notify('صيغة الفيديو غير مدعومة — المسموح: MP4 / WEBM / MOV');
      if (fileRef.current) fileRef.current.value = '';
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      notify('حجم الفيديو يتجاوز الحد الأقصى (25 ميجابايت)');
      if (fileRef.current) fileRef.current.value = '';
      return;
    }

    setUploading(true);
    try {
      const signRes = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'signed_video',
          fileName: file.name,
          contentType: mime,
          size: file.size
        })
      });

      if (signRes.status === 401) {
        notify('انتهت جلسة الأدمن، يتم التحويل لتسجيل الدخول...');
        if (typeof window !== 'undefined') window.location.assign('/login');
        return;
      }

      const signJson = await signRes.json().catch(() => ({}));
      if (!signRes.ok || !signJson.signedUrl || !signJson.path || !signJson.bucket) {
        notify(typeof signJson.error === 'string' ? signJson.error : 'تعذر تجهيز رفع الفيديو');
        return;
      }

      const putRes = await fetch(String(signJson.signedUrl), {
        method: 'PUT',
        headers: {
          'Content-Type': mime,
          'x-upsert': 'false'
        },
        body: file
      });

      if (!putRes.ok) {
        notify('تعذر رفع ملف الفيديو إلى مخزن الملفات');
        return;
      }

      const verifyRes = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'verify_signed_video',
          bucket: signJson.bucket,
          path: signJson.path,
          contentType: mime
        })
      });
      const verifyJson = await verifyRes.json().catch(() => ({}));
      if (!verifyRes.ok || !verifyJson.verified || !verifyJson.publicUrl) {
        notify(
          typeof verifyJson.error === 'string'
            ? verifyJson.error
            : 'فشل التحقق الأمني من صيغة الفيديو المرفوع'
        );
        return;
      }

      const derivedTitle =
        videoTitle.trim() || file.name.replace(/\.[^.]+$/, '') || `${defaultItemPrefix} #${videos.length + 1}`;
      const newItem: PlayerVideoItem = {
        id: `v-${Date.now()}`,
        title: derivedTitle,
        url: String(verifyJson.publicUrl)
      };

      setVideoTitle('');
      await commitVideos([...videos, newItem]);
      notify(`تم رفع الفيديو "${derivedTitle}" بنجاح`);
    } catch {
      notify('حدث خطأ أثناء رفع الفيديو');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function handleRemove(id: string) {
    await commitVideos(videos.filter((v) => v.id !== id));
  }

  return (
    <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-4 space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <h3 className="text-sm font-black text-white flex items-center gap-2">
            <Film className="w-4 h-4 text-[#94CB25]" />
            <span>
              {title} ({videos.length})
            </span>
          </h3>
          <p className="text-[11px] text-[#a1a8b0]">{hint}</p>
        </div>
      </div>

      {/* Add Video Form (File Upload OR External Link) */}
      <div className="rounded-lg bg-[#050706] border border-white/[0.08] p-3.5 space-y-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
          <input
            value={videoTitle}
            onChange={(e) => setVideoTitle(e.target.value)}
            placeholder="عنوان المقطع (مثال: أهداف ومراوغات 2026)"
            className="sm:col-span-5 h-9 rounded-lg bg-[#080b09] border border-white/10 px-3 text-xs outline-none focus:border-[#94CB25]"
          />
          <div className="sm:col-span-7 flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1 min-w-0">
              <Link2 className="w-3.5 h-3.5 text-[#6c737c] absolute right-3 top-2.5" />
              <input
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="رابط يوتيوب أو MP4 مباشر..."
                dir="ltr"
                className="w-full h-9 pr-8 pl-3 rounded-lg bg-[#080b09] border border-white/10 text-xs outline-none focus:border-[#94CB25]"
              />
            </div>
            <button
              type="button"
              disabled={busy || uploading || !videoUrl.trim()}
              onClick={() => void handleAddLink()}
              className="inline-flex items-center justify-center gap-1 px-3.5 h-9 rounded-lg bg-[#94CB25] text-black font-black disabled:opacity-45 hover:brightness-110 shrink-0 cursor-pointer w-full sm:w-auto"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة رابط</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/[0.06]">
          <span className="text-[11px] text-[#a1a8b0]">
            أو ارفع فيديو مباشرة من جهازك (MP4 / WEBM / MOV حتى 25 ميجابايت)
          </span>
          <input
            ref={fileRef}
            type="file"
            accept="video/mp4,video/webm,video/quicktime"
            onChange={handleFileSelect}
            className="hidden"
          />
          <button
            type="button"
            disabled={busy || uploading}
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 h-8 rounded-xl bg-white/[0.08] hover:bg-[#94CB25] hover:text-black border border-white/10 font-extrabold transition cursor-pointer"
          >
            {uploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5 text-[#94CB25]" />
            )}
            <span>{uploading ? 'جاري رفع الفيديو...' : 'رفع ملف فيديو'}</span>
          </button>
        </div>
      </div>

      {/* Videos Grid */}
      {videos.length === 0 ? (
        <div className="rounded-xl bg-black/50 border border-white/[0.07] p-5 text-center text-[#a1a8b0]">
          {emptyMessage}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {videos.map((v, idx) => {
            const ytId = extractYouTubeVideoId(v.url);
            const isDirect = isDirectVideoUrl(v.url);
            return (
              <div
                key={v.id || `${v.url}-${idx}`}
                className="rounded-2xl bg-black/75 border border-white/10 overflow-hidden flex flex-col"
              >
                <div className="aspect-video w-full bg-black relative">
                  {ytId ? (
                    <iframe
                      src={`https://www.youtube-nocookie.com/embed/${ytId}`}
                      title={v.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="w-full h-full border-0"
                    />
                  ) : isDirect ? (
                    <video
                      src={v.url}
                      controls
                      preload="metadata"
                      playsInline
                      className="w-full h-full object-cover bg-black"
                    />
                  ) : (
                    <a
                      href={v.url}
                      target="_blank"
                      rel="noreferrer"
                      className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#0b130e] to-black hover:bg-[#0e1912] transition"
                    >
                      <span className="w-11 h-11 rounded-full bg-[#94CB25] text-black flex items-center justify-center shadow-[0_0_16px_rgba(148,203,37,0.45)]">
                        <Play className="w-5 h-5 fill-current" />
                      </span>
                      <span className="text-[11px] font-bold text-[#d1d5db] inline-flex items-center gap-1">
                        <span>فتح الفيديو</span>
                        <ExternalLink className="w-3 h-3 text-[#94CB25]" />
                      </span>
                    </a>
                  )}
                </div>

                <div className="p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-black text-white truncate">{v.title}</div>
                    <a
                      href={v.url}
                      target="_blank"
                      rel="noreferrer"
                      dir="ltr"
                      className="text-[10px] text-[#94CB25] hover:underline truncate block"
                    >
                      {v.url}
                    </a>
                  </div>
                  <button
                    type="button"
                    disabled={busy || uploading}
                    onClick={() => void handleRemove(v.id)}
                    className="w-8 h-8 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 flex items-center justify-center shrink-0 cursor-pointer"
                    title="حذف الفيديو"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
