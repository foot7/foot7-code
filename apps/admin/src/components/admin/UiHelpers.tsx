'use client';

import { useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, ImagePlus, Loader2, Minus, Plus, Trash2, X } from 'lucide-react';

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = 'تأكيد الحذف',
  busy = false,
  onCancel,
  onConfirm
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-lg bg-[#080b09] border border-red-500/35 p-5 space-y-4 shadow-2xl">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-red-500/15 text-red-400 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="space-y-1 flex-1">
            <h3 className="text-sm font-black text-white">{title}</h3>
            <p className="text-xs text-[#a1a8b0] leading-relaxed">{message}</p>
          </div>
          <button type="button" onClick={onCancel} className="text-[#6c737c] hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="px-4 h-9 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold"
          >
            إلغاء
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className="px-4 h-9 rounded-xl bg-red-500 hover:bg-red-600 text-white text-xs font-black"
          >
            {busy ? 'جاري التنفيذ...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function MediaUploadBox({
  label,
  bucket,
  value,
  onChange,
  onError
}: {
  label: string;
  bucket: 'club-crests' | 'player-portraits' | 'club-media' | 'news-images';
  value: string | null | undefined;
  onChange: (url: string | null) => void;
  onError: (msg: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('bucket', bucket);
      const res = await fetch('/api/admin/upload', { method: 'POST', body: form });
      if (res.status === 401) {
        onError('انتهت جلسة الأدمن، يتم التحويل لتسجيل الدخول...');
        if (typeof window !== 'undefined') window.location.assign('/login');
        return;
      }
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.publicUrl) {
        onError(typeof json.error === 'string' ? json.error : 'تعذر رفع الصورة');
        return;
      }
      onChange(json.publicUrl);
    } catch {
      onError('خطأ أثناء الاتصال بمخزن الصور');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <div className="space-y-1.5">
      <label className="block text-[11px] font-bold text-[#a1a8b0]">{label}</label>
      <div className="flex items-center gap-2">
        {value ? (
          <img
            src={value}
            alt={label}
            className="w-10 h-10 rounded-xl object-cover border border-white/15 shrink-0 bg-black"
          />
        ) : null}

        <input
          type="url"
          dir="ltr"
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value.trim() || null)}
          placeholder="https://... أو ارفع من جهازك"
          className="flex-1 h-9 rounded-xl bg-black border border-white/10 px-3 text-xs text-white outline-none focus:border-[#94CB25]"
        />

        <input
          ref={inputRef}
          type="file"
          accept={
            bucket === 'club-crests'
              ? 'image/png,image/jpeg,image/webp,image/svg+xml'
              : 'image/png,image/jpeg,image/webp'
          }
          className="hidden"
          onChange={handleFileSelect}
        />

        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="h-9 px-3 rounded-xl bg-white/10 hover:bg-[#94CB25] hover:text-black text-xs font-extrabold flex items-center gap-1.5 transition shrink-0"
        >
          {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5" />}
          <span>{uploading ? 'رفع...' : 'رفع صورة'}</span>
        </button>

        {value ? (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="h-9 px-2.5 rounded-xl bg-red-500/10 text-red-400 hover:bg-red-500/20"
            title="إزالة الصورة"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** Shared compact +/- stepper used for deducting and adding points, goal diff, goals, and assists. */
export function QuickStatStepper({
  valueLabel,
  onDecrement,
  onIncrement,
  disableDecrement = false,
  disabled = false,
  decTitle,
  incTitle,
  highlight = true,
  size = 'md',
  valueDir
}: {
  valueLabel: ReactNode;
  onDecrement: () => void;
  onIncrement: () => void;
  disableDecrement?: boolean;
  disabled?: boolean;
  decTitle: string;
  incTitle: string;
  highlight?: boolean;
  size?: 'sm' | 'md';
  valueDir?: 'ltr' | 'rtl';
}) {
  const btnCls = size === 'sm' ? 'w-6 h-6 rounded' : 'w-7 h-7 rounded-md';
  const iconCls = size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5';
  const valCls =
    size === 'sm' ? 'min-w-6 h-6 px-1.5 text-[10.5px] rounded' : 'min-w-10 h-7 px-2 text-[11px] rounded-md';

  return (
    <div className="inline-flex items-center gap-1 shrink-0">
      <button
        type="button"
        disabled={disabled}
        onClick={onIncrement}
        title={incTitle}
        aria-label={incTitle}
        className={`${btnCls} bg-[#94CB25]/12 hover:bg-[#94CB25] text-[#94CB25] hover:text-black border border-[#94CB25]/30 disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center transition cursor-pointer`}
      >
        <Plus className={iconCls} />
      </button>

      <span
        dir={valueDir}
        className={`${valCls} border flex items-center justify-center font-black tabular-nums ${
          highlight
            ? 'bg-[#94CB25]/12 border-[#94CB25]/30 text-[#94CB25]'
            : 'bg-white/[0.05] border-white/[0.08] text-white'
        }`}
      >
        {valueLabel}
      </span>

      <button
        type="button"
        disabled={disabled || disableDecrement}
        onClick={onDecrement}
        title={decTitle}
        aria-label={decTitle}
        className={`${btnCls} bg-red-500/[0.08] hover:bg-red-500/25 text-red-300 border border-red-500/25 disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center transition cursor-pointer`}
      >
        <Minus className={iconCls} />
      </button>
    </div>
  );
}
