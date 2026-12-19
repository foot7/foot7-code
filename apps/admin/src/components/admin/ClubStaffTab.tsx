'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Loader2,
  Pencil,
  Plus,
  Search,
  Shield,
  Trash2,
  UserCheck,
  X
} from 'lucide-react';
import type { Club, ClubStaffItem } from '@/lib/types';
import { normalizeStandingsList } from '@/lib/standings';
import { ConfirmModal, MediaUploadBox } from './UiHelpers';
import type { MutateFn } from './shared';

const ROLE_PRESETS = [
  'رئيس النادي',
  'مدير فني',
  'مدير كرة',
  'إداري الفريق',
  'مدرب حراس',
  'طبيب الفريق'
];

interface ClubStaffTabProps {
  clubs: Club[];
  busy: boolean;
  apiMutate: MutateFn;
  notify: (msg: string) => void;
}

/**
 * Dedicated module for Icon #5 ("إضافة إداريين"):
 * Select club -> add, edit, or remove club management & technical staff with photos and roles.
 */
export function ClubStaffTab({ clubs, busy, apiMutate, notify }: ClubStaffTabProps) {
  const leagueClubs = useMemo(
    () => normalizeStandingsList(clubs),
    [clubs]
  );

  const [clubSearch, setClubSearch] = useState('');
  const [selectedClubId, setSelectedClubId] = useState<string | null>(null);
  const [staffList, setStaffList] = useState<ClubStaffItem[]>([]);
  const [loadingStaff, setLoadingStaff] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [staffName, setStaffName] = useState('');
  const [staffRole, setStaffRole] = useState('مدير فني');
  const [staffAvatarUrl, setStaffAvatarUrl] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ClubStaffItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  const selectedClub = useMemo(
    () => leagueClubs.find((c) => c.id === selectedClubId) ?? null,
    [leagueClubs, selectedClubId]
  );

  const filteredClubs = useMemo(() => {
    const q = clubSearch.trim().toLowerCase();
    return leagueClubs.filter(
      (c) => !q || c.name_ar.toLowerCase().includes(q) || c.city.toLowerCase().includes(q)
    );
  }, [leagueClubs, clubSearch]);

  useEffect(() => {
    setStaffList([]);
    setEditingId(null);
    setStaffName('');
    setStaffRole('مدير فني');
    setStaffAvatarUrl(null);
    if (!selectedClub) return;

    const controller = new AbortController();
    setLoadingStaff(true);
    fetch(`/api/admin/club-extras?clubId=${selectedClub.id}`, { signal: controller.signal })
      .then((r) => {
        if (r.status === 401 && typeof window !== 'undefined') {
          window.location.assign('/login');
          return null;
        }
        return r.ok ? r.json() : null;
      })
      .then((json) => {
        if (!json || controller.signal.aborted) return;
        setStaffList(json.staff ?? []);
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoadingStaff(false);
      });

    return () => controller.abort();
  }, [selectedClub?.id]);

  function resetForm() {
    setEditingId(null);
    setStaffName('');
    setStaffRole('مدير فني');
    setStaffAvatarUrl(null);
  }

  function startEdit(member: ClubStaffItem) {
    setEditingId(member.id);
    setStaffName(member.name);
    setStaffRole(member.role);
    setStaffAvatarUrl(member.avatar_url ?? null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedClub || submittingRef.current) return;
    if (staffName.trim().length < 2 || staffRole.trim().length < 2) {
      notify('يرجى كتابة اسم الإداري والمنصب');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      if (editingId) {
        const out = await apiMutate<{ item: ClubStaffItem }>('/api/admin/club-extras', 'PATCH', {
          id: editingId,
          name: staffName.trim(),
          role: staffRole.trim(),
          avatar_url: staffAvatarUrl
        });
        if (out?.item) {
          setStaffList((prev) => prev.map((x) => (x.id === editingId ? out.item : x)));
          resetForm();
          notify('تم حفظ تعديلات الإداري وتحديث التطبيق');
        }
        return;
      }

      const out = await apiMutate<{ item: ClubStaffItem }>('/api/admin/club-extras', 'POST', {
        kind: 'staff',
        club_id: selectedClub.id,
        name: staffName.trim(),
        role: staffRole.trim(),
        avatar_url: staffAvatarUrl
      });
      if (out?.item) {
        setStaffList((prev) =>
          prev.some((x) => x.id === out.item.id)
            ? prev.map((x) => (x.id === out.item.id ? out.item : x))
            : [...prev, out.item]
        );
        resetForm();
        notify(`تمت إضافة "${out.item.name}" إلى إدارة ${selectedClub.name_ar}`);
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  async function confirmDeleteStaff() {
    if (!selectedClub || !deleteTarget) return;
    const target = deleteTarget;
    const out = await apiMutate<{ deleted: boolean }>(
      `/api/admin/club-extras?kind=staff&id=${target.id}&clubId=${selectedClub.id}`,
      'DELETE'
    );
    if (out?.deleted) {
      setStaffList((prev) => prev.filter((x) => x.id !== target.id));
      if (editingId === target.id) resetForm();
      setDeleteTarget(null);
      notify(`تم حذف "${target.name}" وتحديث الكاش`);
    }
  }

  // Step 1: Select Club Screen
  if (!selectedClub) {
    return (
      <section className="space-y-3.5">
        <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-sm font-black text-white flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#94CB25]" />
              <span>إضافة إداريين — اختر النادي أولاً</span>
            </h1>
            <p className="text-[11px] text-[#6c737c] mt-0.5">
              اختر النادي لإضافة أعضاء مجلس الإدارة والجهاز الفني بصورهم وبياناتهم
            </p>
          </div>

          <div className="relative w-full sm:w-60">
            <Search className="w-3.5 h-3.5 text-[#6c737c] absolute right-2.5 top-2.5" />
            <input
              value={clubSearch}
              onChange={(e) => setClubSearch(e.target.value)}
              placeholder="بحث باسم النادي..."
              className="w-full h-8 pr-8 pl-3 rounded-lg bg-[#050706] border border-white/[0.08] text-xs outline-none focus:border-[#94CB25]"
            />
          </div>
        </div>

        {filteredClubs.length === 0 ? (
          <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-10 text-center space-y-2 text-xs">
            <p className="text-sm font-black text-white">لا توجد أندية مضافة في الدوري</p>
            <p className="text-[#6c737c]">أضف نادياً من تبويب &quot;إضافة نادي&quot; أولاً.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredClubs.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedClubId(c.id)}
                className="text-right rounded-lg bg-[#080b09] border border-white/[0.08] hover:border-[#94CB25]/60 p-3.5 flex items-center justify-between gap-2.5 transition cursor-pointer group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {c.crest_url ? (
                    <img
                      src={c.crest_url}
                      alt={c.name_ar}
                      className="w-11 h-11 rounded-lg object-cover bg-black border border-white/10 shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-lg bg-[#111512] border border-white/10 flex items-center justify-center text-[#94CB25] shrink-0">
                      <Shield className="w-5 h-5" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="font-black text-sm text-white group-hover:text-[#94CB25] transition truncate">
                      {c.name_ar}
                    </div>
                    <div className="text-[11px] text-[#6c737c] truncate">{c.city}</div>
                  </div>
                </div>
                <span className="text-xs font-black text-[#94CB25] shrink-0">إدارة ←</span>
              </button>
            ))}
          </div>
        )}
      </section>
    );
  }

  // Step 2: Staff Management for Selected Club
  return (
    <section className="space-y-4">
      <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setSelectedClubId(null)}
            className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-xs font-extrabold text-white cursor-pointer shrink-0"
          >
            <ArrowRight className="w-3.5 h-3.5 text-[#94CB25]" />
            <span>اختيار نادي آخر</span>
          </button>

          {selectedClub.crest_url ? (
            <img
              src={selectedClub.crest_url}
              alt={selectedClub.name_ar}
              className="w-9 h-9 rounded-lg object-cover bg-black border border-white/10 shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-lg bg-[#111512] border border-white/10 flex items-center justify-center text-[#94CB25] shrink-0">
              <Shield className="w-4 h-4" />
            </div>
          )}

          <div className="min-w-0">
            <h1 className="text-sm font-black text-white truncate">
              إداريو {selectedClub.name_ar} ({staffList.length})
            </h1>
            <p className="text-[11px] text-[#6c737c] truncate">
              إضافة وتعديل مجلس الإدارة والجهاز الفني بصورهم وبياناتهم
            </p>
          </div>
        </div>

        <select
          value={selectedClub.id}
          onChange={(e) => setSelectedClubId(e.target.value)}
          aria-label="تبديل النادي"
          className="w-full sm:w-52 h-9 rounded-lg bg-[#050706] border border-white/[0.08] px-2.5 text-xs font-bold text-white outline-none focus:border-[#94CB25]"
        >
          {leagueClubs.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name_ar}
            </option>
          ))}
        </select>
      </div>

      {/* Add / Edit Staff Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-lg bg-[#080b09] border border-white/[0.08] p-4 space-y-3.5 text-xs"
      >
        <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
          <span className="font-black text-sm text-[#94CB25] flex items-center gap-1.5">
            <UserCheck className="w-4 h-4" />
            <span>{editingId ? 'تعديل بيانات الإداري' : 'إضافة عضو إدارة / جهاز فني جديد'}</span>
          </span>
          {editingId ? (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#a1a8b0] hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>إلغاء التعديل</span>
            </button>
          ) : null}
        </div>

        <MediaUploadBox
          label="صورة الإداري (اختياري)"
          bucket="player-portraits"
          value={staffAvatarUrl}
          onChange={setStaffAvatarUrl}
          onError={notify}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[#a1a8b0] mb-1">الاسم الكامل *</label>
            <input
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
              placeholder="مثال: كابتن محمود عزت"
              required
              className="w-full h-9 rounded-lg bg-[#050706] border border-white/[0.1] px-3 outline-none focus:border-[#94CB25]"
            />
          </div>

          <div>
            <label className="block text-[#a1a8b0] mb-1">المنصب / الصفة الإدارية *</label>
            <input
              value={staffRole}
              onChange={(e) => setStaffRole(e.target.value)}
              placeholder="مثال: مدير كرة"
              required
              className="w-full h-9 rounded-lg bg-[#050706] border border-white/[0.1] px-3 outline-none focus:border-[#94CB25]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {ROLE_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setStaffRole(preset)}
              className={`px-2.5 h-7 rounded-md text-[11px] font-bold border transition cursor-pointer ${
                staffRole === preset
                  ? 'bg-[#94CB25]/15 border-[#94CB25]/45 text-[#94CB25]'
                  : 'bg-[#050706] border-white/[0.08] text-[#a1a8b0] hover:text-white'
              }`}
            >
              {preset}
            </button>
          ))}
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={busy || submitting}
            className="inline-flex items-center gap-1.5 px-4 h-9 rounded-lg bg-[#94CB25] text-black font-black hover:brightness-110 disabled:opacity-50 transition cursor-pointer"
          >
            {submitting || busy ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            <span>
              {submitting || busy ? 'جاري الحفظ...' : editingId ? 'حفظ التعديلات' : 'إضافة الإداري'}
            </span>
          </button>
        </div>
      </form>

      {/* Staff List */}
      <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-4 space-y-3 text-xs">
        <div className="font-black text-white">الإداريون المسجلون في {selectedClub.name_ar}</div>

        {loadingStaff ? (
          <div className="py-8 flex items-center justify-center gap-2 text-[#a1a8b0]">
            <Loader2 className="w-4 h-4 animate-spin text-[#94CB25]" />
            <span>جاري تحميل بيانات الإدارة...</span>
          </div>
        ) : staffList.length === 0 ? (
          <div className="rounded-lg bg-[#050706] border border-white/[0.08] p-8 text-center text-[#a1a8b0]">
            لا يوجد إداريون مضافون لهذا النادي حتى الآن
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {staffList.map((s) => (
              <div
                key={s.id}
                className="rounded-lg bg-[#050706] border border-white/[0.08] p-3 flex items-center justify-between gap-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {s.avatar_url ? (
                    <img
                      src={s.avatar_url}
                      alt={s.name}
                      className="w-11 h-11 rounded-full object-cover bg-black border border-white/15 shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-full bg-white/[0.06] border border-white/10 flex items-center justify-center font-black text-sm text-[#94CB25] shrink-0">
                      {s.name.slice(0, 1)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="font-black text-white truncate">{s.name}</div>
                    <div className="text-[11px] text-[#a1a8b0] truncate">{s.role}</div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => startEdit(s)}
                    className="w-8 h-8 rounded-md bg-white/[0.06] hover:bg-white/12 text-white flex items-center justify-center cursor-pointer"
                    title="تعديل"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setDeleteTarget(s)}
                    className="w-8 h-8 rounded-md bg-red-500/10 hover:bg-red-500/20 text-red-400 flex items-center justify-center cursor-pointer"
                    title="حذف"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="حذف عضو الإدارة"
        message={`هل أنت متأكد من حذف "${deleteTarget?.name ?? ''}"؟`}
        busy={busy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteStaff}
      />
    </section>
  );
}
