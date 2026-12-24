'use client';

import { useMemo, useRef, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Download,
  KeyRound,
  Loader2,
  Mail,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UserCog,
  X
} from 'lucide-react';
import type { Club, FanProfile } from '@/lib/types';
import { normalizeStandingsList } from '@/lib/standings';
import { ConfirmModal } from './UiHelpers';
import type { MutateFn } from './shared';

interface FansManagementTabProps {
  fans: FanProfile[];
  setFans: React.Dispatch<React.SetStateAction<FanProfile[]>>;
  clubs: Club[];
  clubNameById: Map<string, string>;
  busy: boolean;
  apiMutate: MutateFn;
  notify: (msg: string) => void;
}

type StatusFilter = 'all' | 'active' | 'suspended';

function formatArDate(iso?: string | null): string {
  if (!iso) return '—';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '—';
  return new Date(ms).toLocaleDateString('ar-EG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

function fanInitial(name: string): string {
  const cleaned = name.trim();
  return cleaned ? cleaned.charAt(0).toUpperCase() : 'م';
}

export function FansManagementTab({
  fans,
  setFans,
  clubs,
  clubNameById,
  busy,
  apiMutate,
  notify
}: FansManagementTabProps) {
  const leagueClubs = useMemo(() => normalizeStandingsList(clubs), [clubs]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [syncing, setSyncing] = useState(false);

  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newFavClubId, setNewFavClubId] = useState('');

  const [editing, setEditing] = useState<FanProfile | null>(null);
  const [editName, setEditName] = useState('');
  const [editFavClubId, setEditFavClubId] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editActive, setEditActive] = useState(true);

  const [deleteTarget, setDeleteTarget] = useState<FanProfile | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  const telemetry = useMemo(() => {
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    let activeCount = 0;
    let suspendedCount = 0;
    let recentWeek = 0;
    for (const f of fans) {
      if (f.is_active === false) {
        suspendedCount++;
      } else {
        activeCount++;
      }
      if (Date.parse(f.created_at) >= weekAgo) {
        recentWeek++;
      }
    }
    return { total: fans.length, activeCount, suspendedCount, recentWeek };
  }, [fans]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return fans.filter((f) => {
      const isSuspended = f.is_active === false;
      if (statusFilter === 'active' && isSuspended) return false;
      if (statusFilter === 'suspended' && !isSuspended) return false;
      if (!q) return true;
      const identifier = (f.email || f.phone || '').toLowerCase();
      const clubLabel = f.fav_club_id ? (clubNameById.get(f.fav_club_id) ?? '').toLowerCase() : '';
      return (
        f.full_name.toLowerCase().includes(q) ||
        identifier.includes(q) ||
        clubLabel.includes(q)
      );
    });
  }, [fans, search, statusFilter, clubNameById]);

  async function handleRefreshFans() {
    setSyncing(true);
    try {
      const res = await fetch('/api/admin/fans', { cache: 'no-store' });
      if (res.status === 401 && typeof window !== 'undefined') {
        window.location.assign('/login');
        return;
      }
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(json.error || 'تعذر تحديث قائمة المشجعين');
        return;
      }
      if (Array.isArray(json.fans)) {
        setFans(json.fans);
        notify(`تم تحديث قائمة المشجعين (${json.fans.length})`);
      }
    } catch {
      notify('تعذر الاتصال بالخادم لتحديث المشجعين');
    } finally {
      setSyncing(false);
    }
  }

  async function handleCreateFan(e: React.FormEvent) {
    e.preventDefault();
    if (submittingRef.current) return;
    if (newName.trim().length < 2) {
      notify('يرجى إدخال اسم المشجع (حرفين على الأقل)');
      return;
    }
    if (!newEmail.trim().includes('@')) {
      notify('يرجى إدخال بريد إلكتروني صحيح');
      return;
    }
    if (newPassword.length < 8) {
      notify('كلمة المرور يجب أن تكون 8 أحرف على الأقل');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const out = await apiMutate<{ fan: FanProfile | null; fans?: FanProfile[] }>(
        '/api/admin/fans',
        'POST',
        {
          full_name: newName.trim(),
          email: newEmail.trim().toLowerCase(),
          password: newPassword,
          fav_club_id: newFavClubId || null
        }
      );

      if (out) {
        if (Array.isArray(out.fans)) {
          setFans(out.fans);
        } else if (out.fan) {
          setFans((prev) =>
            prev.some((f) => f.id === out.fan!.id)
              ? prev.map((f) => (f.id === out.fan!.id ? (out.fan as FanProfile) : f))
              : [out.fan as FanProfile, ...prev]
          );
        }
        setNewName('');
        setNewEmail('');
        setNewPassword('');
        setNewFavClubId('');
        setShowCreate(false);
        notify('تم إنشاء حساب المشجع بنجاح');
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  function openEditModal(fan: FanProfile) {
    setEditing(fan);
    setEditName(fan.full_name);
    setEditFavClubId(fan.fav_club_id ?? '');
    setEditPassword('');
    setEditActive(fan.is_active !== false);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing || submittingRef.current) return;
    if (editName.trim().length < 2) {
      notify('الاسم يجب أن يكون حرفين على الأقل');
      return;
    }
    if (editPassword.trim() && editPassword.trim().length < 8) {
      notify('كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const out = await apiMutate<{ fan: FanProfile | null; fans?: FanProfile[] }>(
        '/api/admin/fans',
        'PATCH',
        {
          id: editing.id,
          user_id: editing.user_id ?? null,
          full_name: editName.trim(),
          fav_club_id: editFavClubId || null,
          is_active: editActive,
          ...(editPassword.trim() ? { new_password: editPassword.trim() } : {})
        }
      );

      if (out) {
        if (Array.isArray(out.fans)) {
          setFans(out.fans);
        } else if (out.fan) {
          setFans((prev) => prev.map((f) => (f.id === editing.id ? (out.fan as FanProfile) : f)));
        }
        setEditing(null);
        notify(`تم حفظ تعديلات "${editName.trim()}"`);
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  async function handleToggleActive(fan: FanProfile) {
    const nextActive = fan.is_active === false;
    const out = await apiMutate<{ fan: FanProfile | null; fans?: FanProfile[] }>(
      '/api/admin/fans',
      'PATCH',
      {
        id: fan.id,
        user_id: fan.user_id ?? null,
        is_active: nextActive
      }
    );
    if (out) {
      if (Array.isArray(out.fans)) {
        setFans(out.fans);
      } else if (out.fan) {
        setFans((prev) => prev.map((f) => (f.id === fan.id ? (out.fan as FanProfile) : f)));
      }
      notify(nextActive ? `تم تفعيل حساب "${fan.full_name}"` : `تم إيقاف حساب "${fan.full_name}"`);
    }
  }

  async function confirmDeleteFan() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    const qs = target.user_id
      ? `id=${encodeURIComponent(target.id)}&userId=${encodeURIComponent(target.user_id)}`
      : `id=${encodeURIComponent(target.id)}`;

    const out = await apiMutate<{ deleted: boolean; fans?: FanProfile[] }>(
      `/api/admin/fans?${qs}`,
      'DELETE'
    );
    if (out?.deleted) {
      if (Array.isArray(out.fans)) {
        setFans(out.fans);
      } else {
        setFans((prev) => prev.filter((f) => f.id !== target.id));
      }
      setDeleteTarget(null);
      notify(`تم حذف حساب المشجع "${target.full_name}"`);
    }
  }

  function handleExportCsv() {
    const rows = [
      ['الاسم', 'البريد الإلكتروني / المعرف', 'النادي المفضل', 'الحالة', 'تاريخ التسجيل', 'آخر دخول'],
      ...filtered.map((f) => [
        f.full_name,
        f.email || f.phone || '',
        f.fav_club_id ? clubNameById.get(f.fav_club_id) ?? '' : '',
        f.is_active === false ? 'موقوف' : 'نشط',
        f.created_at,
        f.last_sign_in_at ?? ''
      ])
    ];
    const csv =
      '\uFEFF' +
      rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `foot7-fans-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="space-y-3.5">
      {/* Compact System Header */}
      <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-sm font-black text-white flex items-center gap-2">
            <UserCog className="w-4 h-4 text-[#94CB25]" />
            <span>إدارة المشجعين ({fans.length})</span>
          </h1>
          <p className="text-[11px] text-[#6c737c] mt-0.5">
            متابعة حسابات المشجعين المسجلين من التطبيق، إضافة حساب جديد، تعديل البيانات أو إيقاف الحسابات
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            disabled={syncing || busy}
            onClick={() => void handleRefreshFans()}
            className="h-8 px-3 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-bold text-[#d1d5db] flex items-center gap-1.5 transition cursor-pointer"
          >
            {syncing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#94CB25]" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5 text-[#94CB25]" />
            )}
            <span>تحديث</span>
          </button>

          {filtered.length > 0 ? (
            <button
              type="button"
              onClick={handleExportCsv}
              className="h-8 px-3 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-bold text-[#d1d5db] flex items-center gap-1.5 transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#94CB25]" />
              <span>تصدير CSV</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="h-8 px-3.5 rounded-lg bg-[#94CB25] text-black text-xs font-black flex items-center gap-1.5 cursor-pointer"
          >
            {showCreate ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{showCreate ? 'إغلاق النموذج' : 'إضافة مشجع'}</span>
          </button>
        </div>
      </div>

      {/* Telemetry Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
        <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-3">
          <div className="text-[11px] font-bold text-[#6c737c]">إجمالي المشجعين</div>
          <div className="text-xl font-black text-white mt-1 tabular-nums">{telemetry.total}</div>
        </div>
        <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-3">
          <div className="text-[11px] font-bold text-[#6c737c]">حسابات نشطة</div>
          <div className="text-xl font-black text-[#94CB25] mt-1 tabular-nums">
            {telemetry.activeCount}
          </div>
        </div>
        <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-3">
          <div className="text-[11px] font-bold text-[#6c737c]">مسجلون آخر 7 أيام</div>
          <div className="text-xl font-black text-white mt-1 tabular-nums">
            {telemetry.recentWeek}
          </div>
        </div>
        <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-3">
          <div className="text-[11px] font-bold text-[#6c737c]">حسابات موقوفة</div>
          <div
            className={`text-xl font-black mt-1 tabular-nums ${
              telemetry.suspendedCount > 0 ? 'text-red-400' : 'text-[#6c737c]'
            }`}
          >
            {telemetry.suspendedCount}
          </div>
        </div>
      </div>

      {/* Create Fan Form */}
      {showCreate ? (
        <form
          onSubmit={handleCreateFan}
          className="rounded-lg bg-[#080b09] border border-[#94CB25]/35 p-4 space-y-3 text-xs"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-black text-white">إنشاء حساب مشجع جديد</h2>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="text-[#6c737c] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold text-[#a1a8b0] mb-1">
                الاسم الكامل
              </label>
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="مثال: أحمد محمود"
                required
                className="w-full h-9 rounded-lg bg-[#050706] border border-white/[0.1] px-3 text-xs text-white outline-none focus:border-[#94CB25]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#a1a8b0] mb-1">
                البريد الإلكتروني
              </label>
              <input
                type="email"
                dir="ltr"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="fan@example.com"
                required
                className="w-full h-9 rounded-lg bg-[#050706] border border-white/[0.1] px-3 text-xs text-white outline-none focus:border-[#94CB25]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#a1a8b0] mb-1">
                كلمة المرور
              </label>
              <input
                type="password"
                dir="ltr"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="8 أحرف على الأقل"
                minLength={8}
                required
                className="w-full h-9 rounded-lg bg-[#050706] border border-white/[0.1] px-3 text-xs text-white outline-none focus:border-[#94CB25]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#a1a8b0] mb-1">
                النادي المفضل (اختياري)
              </label>
              <select
                value={newFavClubId}
                onChange={(e) => setNewFavClubId(e.target.value)}
                className="w-full h-9 rounded-lg bg-[#050706] border border-white/[0.1] px-2.5 text-xs text-white outline-none focus:border-[#94CB25]"
              >
                <option value="">بدون تحديد</option>
                {leagueClubs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name_ar}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-3.5 h-8 rounded-lg bg-white/[0.06] text-[#d1d5db] font-bold cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={busy || submitting}
              className="px-4 h-8 rounded-lg bg-[#94CB25] text-black font-black cursor-pointer disabled:opacity-50"
            >
              {submitting || busy ? 'جاري الحفظ...' : 'حفظ الحساب'}
            </button>
          </div>
        </form>
      ) : null}

      {/* Search & Filter Bar */}
      <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative flex-1 min-w-[200px] max-w-md">
          <Search className="w-3.5 h-3.5 text-[#6c737c] absolute right-2.5 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث بالاسم أو البريد الإلكتروني..."
            className="w-full h-8 pr-8 pl-3 rounded-lg bg-[#050706] border border-white/[0.08] text-xs text-white outline-none focus:border-[#94CB25]"
          />
        </div>

        <div className="flex items-center gap-1.5 text-[11px]">
          {(
            [
              { key: 'all', label: `الكل (${telemetry.total})` },
              { key: 'active', label: `نشط (${telemetry.activeCount})` },
              { key: 'suspended', label: `موقوف (${telemetry.suspendedCount})` }
            ] as const
          ).map((item) => {
            const active = statusFilter === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setStatusFilter(item.key)}
                className={`h-8 px-3 rounded-lg font-bold border transition cursor-pointer ${
                  active
                    ? 'bg-[#94CB25]/15 border-[#94CB25]/40 text-[#94CB25]'
                    : 'bg-[#050706] border-white/[0.08] text-[#a1a8b0] hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Fans List */}
      <div className="rounded-lg bg-[#080b09] border border-white/[0.08] overflow-hidden text-xs">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-1.5">
            <div className="text-sm font-black text-white">لا توجد حسابات مشجعين مطابقة</div>
            <p className="text-[11px] text-[#6c737c]">
              بمجرد تسجيل أي مشجع من التطبيق بالبريد الإلكتروني أو إضافته من هنا سيظهر حسابه مباشرة.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-right">
                <thead className="bg-[#050706] border-b border-white/[0.08] text-[11px] font-extrabold text-[#6c737c]">
                  <tr>
                    <th className="py-2.5 px-3.5">المشجع</th>
                    <th className="py-2.5 px-3">البريد الإلكتروني</th>
                    <th className="py-2.5 px-3">الحالة</th>
                    <th className="py-2.5 px-3">تاريخ التسجيل</th>
                    <th className="py-2.5 px-3">آخر دخول</th>
                    <th className="py-2.5 px-3.5 text-left">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {filtered.map((f) => {
                    const isActive = f.is_active !== false;
                    const favClubName = f.fav_club_id ? clubNameById.get(f.fav_club_id) : null;
                    return (
                      <tr key={f.id} className="hover:bg-white/[0.025] transition">
                        <td className="py-2.5 px-3.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-[#94CB25]/12 border border-[#94CB25]/25 text-[#94CB25] font-black flex items-center justify-center shrink-0">
                              {fanInitial(f.full_name)}
                            </div>
                            <div className="min-w-0">
                              <div className="font-black text-white truncate">{f.full_name}</div>
                              {favClubName ? (
                                <div className="text-[10.5px] text-[#94CB25] truncate">
                                  يشجع: {favClubName}
                                </div>
                              ) : null}
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="text-[#d1d5db] font-medium" dir="ltr">
                            {f.email || f.phone || '—'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-extrabold border ${
                              isActive
                                ? 'bg-[#94CB25]/12 border-[#94CB25]/30 text-[#94CB25]'
                                : 'bg-red-500/12 border-red-500/30 text-red-400'
                            }`}
                          >
                            {isActive ? 'نشط' : 'موقوف'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-[#a1a8b0] tabular-nums">
                          {formatArDate(f.created_at)}
                        </td>
                        <td className="py-2.5 px-3 text-[#6c737c] tabular-nums">
                          {f.last_sign_in_at ? formatArDate(f.last_sign_in_at) : '—'}
                        </td>
                        <td className="py-2.5 px-3.5">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => openEditModal(f)}
                              title="تعديل بيانات المشجع"
                              className="h-7 px-2.5 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-[#e5e7eb] font-bold flex items-center gap-1 transition cursor-pointer"
                            >
                              <Pencil className="w-3 h-3 text-[#94CB25]" />
                              <span>تعديل</span>
                            </button>

                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleToggleActive(f)}
                              title={isActive ? 'إيقاف الحساب' : 'تفعيل الحساب'}
                              className={`h-7 px-2.5 rounded-md font-bold flex items-center gap-1 border transition cursor-pointer ${
                                isActive
                                  ? 'bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/25 text-amber-300'
                                  : 'bg-[#94CB25]/12 hover:bg-[#94CB25]/25 border-[#94CB25]/30 text-[#94CB25]'
                              }`}
                            >
                              {isActive ? (
                                <>
                                  <Ban className="w-3 h-3" />
                                  <span>إيقاف</span>
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>تفعيل</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setDeleteTarget(f)}
                              title="حذف حساب المشجع"
                              className="w-7 h-7 rounded-md bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 flex items-center justify-center transition cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-white/[0.06]">
              {filtered.map((f) => {
                const isActive = f.is_active !== false;
                const favClubName = f.fav_club_id ? clubNameById.get(f.fav_club_id) : null;
                return (
                  <div key={f.id} className="p-3.5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-[#94CB25]/12 border border-[#94CB25]/25 text-[#94CB25] font-black flex items-center justify-center shrink-0">
                          {fanInitial(f.full_name)}
                        </div>
                        <div className="min-w-0">
                          <div className="font-black text-white truncate">{f.full_name}</div>
                          <div className="text-[11px] text-[#a1a8b0] flex items-center gap-1 truncate" dir="ltr">
                            <Mail className="w-3 h-3 text-[#6c737c] shrink-0" />
                            <span className="truncate">{f.email || f.phone || '—'}</span>
                          </div>
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border shrink-0 ${
                          isActive
                            ? 'bg-[#94CB25]/12 border-[#94CB25]/30 text-[#94CB25]'
                            : 'bg-red-500/12 border-red-500/30 text-red-400'
                        }`}
                      >
                        {isActive ? 'نشط' : 'موقوف'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[#6c737c]">
                      <span>التسجيل: {formatArDate(f.created_at)}</span>
                      {favClubName ? (
                        <span className="text-[#94CB25] font-bold">{favClubName}</span>
                      ) : null}
                      {f.last_sign_in_at ? (
                        <span>آخر دخول: {formatArDate(f.last_sign_in_at)}</span>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => openEditModal(f)}
                        className="flex-1 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3 text-[#94CB25]" />
                        <span>تعديل</span>
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleToggleActive(f)}
                        className={`flex-1 h-8 rounded-lg font-bold flex items-center justify-center gap-1.5 border cursor-pointer ${
                          isActive
                            ? 'bg-amber-500/10 border-amber-500/25 text-amber-300'
                            : 'bg-[#94CB25]/12 border-[#94CB25]/30 text-[#94CB25]'
                        }`}
                      >
                        {isActive ? <Ban className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />}
                        <span>{isActive ? 'إيقاف' : 'تفعيل'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setDeleteTarget(f)}
                        aria-label="حذف حساب المشجع"
                        className="w-8 h-8 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Edit Fan Modal */}
      {editing ? (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-md rounded-xl bg-[#080b09] border border-white/[0.12] p-5 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-white">تعديل بيانات المشجع</h3>
                <p className="text-[11px] text-[#6c737c] mt-0.5" dir="ltr">
                  {editing.email || editing.phone || editing.id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="text-[#6c737c] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-[#a1a8b0] mb-1">
                  الاسم الكامل
                </label>
                <input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                  className="w-full h-9 rounded-lg bg-[#050706] border border-white/[0.1] px-3 text-xs text-white outline-none focus:border-[#94CB25]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#a1a8b0] mb-1">
                  النادي المفضل
                </label>
                <select
                  value={editFavClubId}
                  onChange={(e) => setEditFavClubId(e.target.value)}
                  className="w-full h-9 rounded-lg bg-[#050706] border border-white/[0.1] px-2.5 text-xs text-white outline-none focus:border-[#94CB25]"
                >
                  <option value="">بدون تحديد</option>
                  {leagueClubs.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name_ar}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#a1a8b0] mb-1 flex items-center gap-1">
                  <KeyRound className="w-3 h-3 text-[#94CB25]" />
                  <span>تعيين كلمة مرور جديدة (اختياري)</span>
                </label>
                <input
                  type="password"
                  dir="ltr"
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  placeholder="اتركه فارغاً للإبقاء على كلمة المرور الحالية"
                  className="w-full h-9 rounded-lg bg-[#050706] border border-white/[0.1] px-3 text-xs text-white outline-none focus:border-[#94CB25]"
                />
              </div>

              <div className="rounded-lg bg-[#050706] border border-white/[0.08] px-3 py-2.5 flex items-center justify-between">
                <div>
                  <div className="font-bold text-white">حالة الحساب</div>
                  <div className="text-[10.5px] text-[#6c737c]">
                    {editActive ? 'الحساب نشط ويمكنه الدخول للتطبيق' : 'الحساب موقوف وممنوع من الدخول'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditActive((v) => !v)}
                  className={`px-3 h-7 rounded-md font-black border transition cursor-pointer ${
                    editActive
                      ? 'bg-[#94CB25]/15 border-[#94CB25]/40 text-[#94CB25]'
                      : 'bg-red-500/15 border-red-500/40 text-red-400'
                  }`}
                >
                  {editActive ? 'نشط' : 'موقوف'}
                </button>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => setEditing(null)}
                className="px-4 h-9 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-xs font-bold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={busy || submitting}
                className="px-5 h-9 rounded-lg bg-[#94CB25] text-black text-xs font-black cursor-pointer disabled:opacity-50"
              >
                {submitting || busy ? 'جاري الحفظ...' : 'حفظ التغييرات'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="حذف حساب المشجع"
        message={`هل أنت متأكد من حذف حساب المشجع "${deleteTarget?.full_name ?? ''}" نهائياً من قاعدة البيانات؟`}
        busy={busy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteFan}
      />
    </section>
  );
}
