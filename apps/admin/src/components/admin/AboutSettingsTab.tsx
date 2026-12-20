'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, Info, MessageCircle, Save, Sparkles } from 'lucide-react';
import {
  buildManagementWhatsAppUrl,
  DEFAULT_APP_ABOUT_SETTINGS,
  normalizeWhatsAppDigits
} from '@/lib/about-shared';
import type { AppAboutSettings } from '@/lib/types';
import type { MutateFn } from './shared';

interface AboutSettingsTabProps {
  about: AppAboutSettings;
  setAbout: React.Dispatch<React.SetStateAction<AppAboutSettings>>;
  busy: boolean;
  apiMutate: MutateFn;
  notify: (msg: string) => void;
}

export function AboutSettingsTab({
  about,
  setAbout,
  busy,
  apiMutate,
  notify
}: AboutSettingsTabProps) {
  const [aboutTitle, setAboutTitle] = useState(
    about.about_title || DEFAULT_APP_ABOUT_SETTINGS.about_title
  );
  const [aboutBody, setAboutBody] = useState(
    about.about_body || DEFAULT_APP_ABOUT_SETTINGS.about_body
  );
  const [whatWeDoTitle, setWhatWeDoTitle] = useState(
    about.what_we_do_title || DEFAULT_APP_ABOUT_SETTINGS.what_we_do_title
  );
  const [whatWeDoBody, setWhatWeDoBody] = useState(
    about.what_we_do_body || DEFAULT_APP_ABOUT_SETTINGS.what_we_do_body
  );
  const [whatsappPhone, setWhatsappPhone] = useState(about.whatsapp_phone ?? '');
  const [whatsappLabel, setWhatsappLabel] = useState(
    about.whatsapp_label || DEFAULT_APP_ABOUT_SETTINGS.whatsapp_label
  );

  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  useEffect(() => {
    setAboutTitle(about.about_title || DEFAULT_APP_ABOUT_SETTINGS.about_title);
    setAboutBody(about.about_body || DEFAULT_APP_ABOUT_SETTINGS.about_body);
    setWhatWeDoTitle(about.what_we_do_title || DEFAULT_APP_ABOUT_SETTINGS.what_we_do_title);
    setWhatWeDoBody(about.what_we_do_body || DEFAULT_APP_ABOUT_SETTINGS.what_we_do_body);
    setWhatsappPhone(about.whatsapp_phone ?? '');
    setWhatsappLabel(about.whatsapp_label || DEFAULT_APP_ABOUT_SETTINGS.whatsapp_label);
  }, [about]);

  const trimmedPhone = whatsappPhone.trim();
  const normalizedIntl = useMemo(() => normalizeWhatsAppDigits(trimmedPhone), [trimmedPhone]);
  const previewWaUrl = useMemo(() => buildManagementWhatsAppUrl(trimmedPhone), [trimmedPhone]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (savingRef.current || busy) return;

    if (aboutBody.trim().length < 5 || whatWeDoBody.trim().length < 5) {
      notify('يرجى كتابة محتوى واضح لقسمي «من نحن» و«ماذا نقدم»');
      return;
    }
    if (trimmedPhone && !normalizedIntl) {
      notify('صيغة رقم الواتساب غير صالحة — أدخل رقماً مثل 01012345678 أو +201012345678');
      return;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      const out = await apiMutate<{ about: AppAboutSettings }>('/api/admin/about', 'PATCH', {
        about_title: aboutTitle.trim() || DEFAULT_APP_ABOUT_SETTINGS.about_title,
        about_body: aboutBody.trim(),
        what_we_do_title: whatWeDoTitle.trim() || DEFAULT_APP_ABOUT_SETTINGS.what_we_do_title,
        what_we_do_body: whatWeDoBody.trim(),
        whatsapp_phone: trimmedPhone,
        whatsapp_label: whatsappLabel.trim() || DEFAULT_APP_ABOUT_SETTINGS.whatsapp_label
      });
      if (out?.about) {
        setAbout(out.about);
        notify('تم حفظ «من نحن وواتساب الإدارة» وتحديث التطبيق بنجاح');
      }
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      {/* Configuration Form */}
      <form
        onSubmit={handleSubmit}
        className="xl:col-span-7 rounded-2xl bg-[#0b0d0b] border border-white/[0.08] p-4 sm:p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] pb-3.5">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#94CB25]/15 border border-[#94CB25]/35 text-[#94CB25] flex items-center justify-center shrink-0 font-black text-base">
              !
            </span>
            <div>
              <h2 className="text-sm font-black text-white">إعدادات «من نحن» والتواصل</h2>
              <p className="text-[11px] text-[#a1a8b0]">
                تظهر في تابات وصفحات الحساب الشخصي داخل التطبيق (من نحن • ماذا نقدم • تواصل واتساب)
              </p>
            </div>
          </div>
          {about.updated_at ? (
            <span className="hidden sm:inline-flex px-2 py-1 rounded-md bg-white/[0.04] border border-white/[0.08] text-[10px] font-bold text-[#94CB25]">
              محدّث تلقائياً
            </span>
          ) : null}
        </div>

        {/* Section 1: Who we are */}
        <div className="rounded-xl bg-white/[0.02] border border-white/[0.07] p-3.5 space-y-3">
          <div className="text-xs font-black text-[#94CB25] flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5" />
            <span>القسم الأول: من نحن</span>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-bold text-[#a1a8b0]">العنوان</label>
            <input
              type="text"
              maxLength={80}
              value={aboutTitle}
              onChange={(e) => setAboutTitle(e.target.value)}
              placeholder="مثال: من نحن"
              className="w-full h-10 rounded-lg bg-[#050706] border border-white/[0.1] px-3 text-xs text-white focus:outline-none focus:border-[#94CB25]/60"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-bold text-[#a1a8b0]">نبذة مبسطة عن المنصة والدوري</label>
            <textarea
              rows={3}
              maxLength={1200}
              value={aboutBody}
              onChange={(e) => setAboutBody(e.target.value)}
              placeholder="اكتب تعريفاً مختصراً واحترافياً عن FOOT7..."
              className="w-full rounded-lg bg-[#050706] border border-white/[0.1] p-3 text-xs text-white leading-6 focus:outline-none focus:border-[#94CB25]/60 resize-y"
            />
          </div>
        </div>

        {/* Section 2: What we do */}
        <div className="rounded-xl bg-white/[0.02] border border-white/[0.07] p-3.5 space-y-3">
          <div className="text-xs font-black text-[#94CB25] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>القسم الثاني: ماذا نقدم</span>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-bold text-[#a1a8b0]">العنوان</label>
            <input
              type="text"
              maxLength={80}
              value={whatWeDoTitle}
              onChange={(e) => setWhatWeDoTitle(e.target.value)}
              placeholder="مثال: ماذا نقدم"
              className="w-full h-10 rounded-lg bg-[#050706] border border-white/[0.1] px-3 text-xs text-white focus:outline-none focus:border-[#94CB25]/60"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-bold text-[#a1a8b0]">
              إيه اللي بنعمله (يمكن كتابة كل نقطة في سطر)
            </label>
            <textarea
              rows={4}
              maxLength={1500}
              value={whatWeDoBody}
              onChange={(e) => setWhatWeDoBody(e.target.value)}
              placeholder="• تغطية أخبار الدوري...&#10;• جدول الترتيب والهدافين...&#10;• سوق انتقالات اللاعبين..."
              className="w-full rounded-lg bg-[#050706] border border-white/[0.1] p-3 text-xs text-white leading-6 focus:outline-none focus:border-[#94CB25]/60 resize-y"
            />
          </div>
        </div>

        {/* Section 3: Management WhatsApp */}
        <div className="rounded-xl bg-emerald-500/[0.04] border border-emerald-500/20 p-3.5 space-y-3">
          <div className="text-xs font-black text-emerald-400 flex items-center gap-1.5">
            <MessageCircle className="w-3.5 h-3.5" />
            <span>التواصل مع الإدارة عبر واتساب</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-[#a1a8b0]">رقم واتساب الإدارة</label>
              <input
                type="text"
                dir="ltr"
                maxLength={24}
                value={whatsappPhone}
                onChange={(e) => setWhatsappPhone(e.target.value)}
                placeholder="01012345678 أو +201012345678"
                className="w-full h-10 rounded-lg bg-[#050706] border border-white/[0.12] px-3 text-xs text-white text-left focus:outline-none focus:border-emerald-400/60"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-[#a1a8b0]">نص زر التواصل</label>
              <input
                type="text"
                maxLength={60}
                value={whatsappLabel}
                onChange={(e) => setWhatsappLabel(e.target.value)}
                placeholder="تواصل عبر واتساب مع الإدارة"
                className="w-full h-10 rounded-lg bg-[#050706] border border-white/[0.12] px-3 text-xs text-white focus:outline-none focus:border-emerald-400/60"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            {trimmedPhone ? (
              normalizedIntl ? (
                <span className="text-emerald-300 font-bold" dir="ltr">
                  ✓ الرابط الفعّال: wa.me/{normalizedIntl}
                </span>
              ) : (
                <span className="text-red-400 font-bold">
                  صيغة الرقم غير مكتملة (مطلوب 8 أرقام دولية على الأقل)
                </span>
              )
            ) : (
              <span className="text-[#a1a8b0]">
                اتركه فارغاً لحين تجهيز رقم الإدارة الرسمي — سيظهر زر معطل أنيق في التطبيق.
              </span>
            )}

            {previewWaUrl ? (
              <a
                href={previewWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-emerald-300 hover:text-emerald-200 font-bold underline underline-offset-4"
              >
                <span>تجربة فتح واتساب</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            ) : null}
          </div>
        </div>

        <button
          type="submit"
          disabled={saving || busy}
          className="w-full h-11 rounded-xl bg-[#94CB25] hover:bg-[#a3da30] disabled:opacity-60 text-black font-black text-xs flex items-center justify-center gap-2 transition cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'جارٍ الحفظ والمزامنة...' : 'حفظ الإعدادات ونشرها للتطبيق'}</span>
        </button>
      </form>

      {/* Live Account Tabs Preview */}
      <div className="xl:col-span-5 rounded-2xl bg-[#0b0d0b] border border-white/[0.08] p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-black text-white">معاينة حية داخل التطبيق</span>
          <span className="px-2 py-0.5 rounded-full bg-[#94CB25]/15 border border-[#94CB25]/30 text-[10px] font-bold text-[#94CB25]">
            الحساب الشخصي
          </span>
        </div>

        {/* Simulated Account Sub-Tabs Bar */}
        <div className="rounded-xl bg-[#060806] border border-white/[0.1] grid grid-cols-3 text-center text-[11px] font-black overflow-hidden">
          <span className="py-2.5 text-[#94CB25] border-b-2 border-[#94CB25] truncate px-1">
            {aboutTitle.trim() || DEFAULT_APP_ABOUT_SETTINGS.about_title}
          </span>
          <span className="py-2.5 text-[#a1a8b0] truncate px-1">
            {whatWeDoTitle.trim() || DEFAULT_APP_ABOUT_SETTINGS.what_we_do_title}
          </span>
          <span className="py-2.5 text-[#a1a8b0] truncate px-1">تواصل واتساب</span>
        </div>

        {/* Simulated Floating Modal Card */}
        <div className="rounded-2xl bg-[#090c09] border border-white/[0.1] p-4 space-y-3 shadow-2xl">
          <div className="flex items-center justify-between border-b border-white/[0.07] pb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-black border border-[#94CB25]/40 flex items-center justify-center overflow-hidden">
                <img src="/logo-dark-mark.png" alt="" className="w-6 h-3 object-contain" />
              </div>
              <div>
                <div className="text-xs font-black text-white">FOOT7</div>
                <div className="text-[10px] text-[#94CB25] font-bold">عن المنصة والإدارة</div>
              </div>
            </div>
            <span className="w-7 h-7 rounded-full bg-white/[0.05] text-[#a1a8b0] text-xs font-bold flex items-center justify-center">
              ✕
            </span>
          </div>

          <div className="rounded-xl bg-[#121512] border border-white/[0.07] p-3 space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="w-1 h-3.5 rounded-full bg-[#94CB25]" />
              <span className="text-xs font-black text-white">
                {aboutTitle.trim() || DEFAULT_APP_ABOUT_SETTINGS.about_title}
              </span>
            </div>
            <p className="text-[11.5px] text-[#d1d5db] leading-5 whitespace-pre-line">
              {aboutBody.trim() || DEFAULT_APP_ABOUT_SETTINGS.about_body}
            </p>
          </div>

          <div className="rounded-xl bg-[#121512] border border-white/[0.07] p-3 space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="w-1 h-3.5 rounded-full bg-[#94CB25]" />
              <span className="text-xs font-black text-white">
                {whatWeDoTitle.trim() || DEFAULT_APP_ABOUT_SETTINGS.what_we_do_title}
              </span>
            </div>
            <p className="text-[11.5px] text-[#d1d5db] leading-5 whitespace-pre-line">
              {whatWeDoBody.trim() || DEFAULT_APP_ABOUT_SETTINGS.what_we_do_body}
            </p>
          </div>

          {previewWaUrl ? (
            <div className="h-11 rounded-xl bg-emerald-500/10 border border-emerald-400/35 px-3 flex items-center justify-center gap-2 text-xs font-extrabold text-[#e5e7eb]">
              <MessageCircle className="w-4 h-4 text-emerald-400" />
              <span>{whatsappLabel.trim() || DEFAULT_APP_ABOUT_SETTINGS.whatsapp_label}</span>
            </div>
          ) : (
            <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] py-2.5 text-center text-[11px] font-bold text-[#6c737c]">
              رقم واتساب الإدارة غير مضاف بعد
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
