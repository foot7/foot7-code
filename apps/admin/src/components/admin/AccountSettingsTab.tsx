'use client';

import { useState } from 'react';
import {
  Check,
  Database,
  KeyRound,
  LogOut,
  RefreshCw,
  ShieldCheck,
  UserCheck
} from 'lucide-react';
import { ADMIN_ROLE_META, type AdminRole } from '@/lib/roles';
import type { LeagueGroup } from '@/lib/types';
import type { MutateFn } from './shared';

export type AccountSubPage = 'profile' | 'system';

interface AccountSettingsTabProps {
  subPage: AccountSubPage;
  adminProfile: {
    userId: string;
    email: string;
    role: AdminRole;
    fullName: string;
    jobTitle: string;
  } | null;
  onProfileUpdated: (next: { fullName: string; jobTitle: string }) => void;
  groups: LeagueGroup[];
  setGroups: React.Dispatch<React.SetStateAction<LeagueGroup[]>>;
  supabaseReady: boolean;
  redisReady: boolean;
  busy: boolean;
  apiMutate: MutateFn;
  notify: (msg: string) => void;
  onPurgeCache: () => void;
  onSignOut: () => void;
}

export function AccountSettingsTab({
  subPage,
  adminProfile,
  onProfileUpdated,
  groups,
  setGroups,
  supabaseReady,
  redisReady,
  busy,
  apiMutate,
  notify,
  onPurgeCache,
  onSignOut
}: AccountSettingsTabProps) {
  const [fullName, setFullName] = useState(adminProfile?.fullName ?? '');
  const [jobTitle, setJobTitle] = useState(adminProfile?.jobTitle ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingAccount, setSavingAccount] = useState(false);

  const mainGroup = groups[0];
  const [leagueTitle, setLeagueTitle] = useState(
    mainGroup?.title ?? 'دوري FOOT7 السباعي — مصر'
  );

  const roleMeta = adminProfile ? ADMIN_ROLE_META[adminProfile.role] : ADMIN_ROLE_META.admin;

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!adminProfile) {
      notify('وضع العرض غير متصل بحساب فعلي');
      return;
    }
    if (fullName.trim().length < 2) {
      notify('أدخل الاسم الكامل (حرفين على الأقل)');
      return;
    }
    if (newPassword || currentPassword || confirmPassword) {
      if (!currentPassword) {
        notify('أدخل كلمة المرور الحالية لتغيير كلمة المرور');
        return;
      }
      if (newPassword.length < 8) {
        notify('كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل');
        return;
      }
      if (newPassword !== confirmPassword) {
        notify('كلمة المرور الجديدة وتأكيدها غير متطابقتين');
        return;
      }
    }

    setSavingAccount(true);
    try {
      const out = await apiMutate<{
        ok: boolean;
        passwordChanged?: boolean;
        profile?: { fullName: string; jobTitle: string };
      }>('/api/admin/account', 'PATCH', {
        full_name: fullName.trim(),
        job_title: jobTitle.trim(),
        ...(newPassword ? { current_password: currentPassword, new_password: newPassword } : {})
      });
      if (out?.ok && out.profile) {
        onProfileUpdated({
          fullName: out.profile.fullName,
          jobTitle: out.profile.jobTitle
        });
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        notify(
          out.passwordChanged
            ? 'تم تحديث بيانات الحساب وتغيير كلمة المرور بنجاح'
            : 'تم حفظ بيانات الحساب بنجاح'
        );
      }
    } finally {
      setSavingAccount(false);
    }
  }

  async function handleSaveLeagueIdentity(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = leagueTitle.trim();
    if (!trimmed) return;
    if (mainGroup?.id) {
      const out = await apiMutate<{ group: LeagueGroup }>('/api/admin/groups', 'PATCH', {
        id: mainGroup.id,
        title: trimmed
      });
      if (out?.group) {
        setGroups((prev) => prev.map((g) => (g.id === mainGroup.id ? out.group : g)));
        notify('تم تحديث اسم الدوري وتفريغ الكاش');
      }
    } else {
      const out = await apiMutate<{ group: LeagueGroup }>('/api/admin/groups', 'POST', {
        slug: 'egypt-foot7',
        title: trimmed,
        teams_count_label: 'دوري موحّد'
      });
      if (out?.group) {
        setGroups([out.group]);
        notify('تم حفظ هوية الدوري وتفريغ الكاش');
      }
    }
  }

  if (subPage === 'system') {
    return (
      <section className="space-y-4 text-xs">
        <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-black text-white flex items-center gap-2">
                <Database className="w-4 h-4 text-[#94CB25]" />
                <span>إعدادات المنصة والاتصال</span>
              </h2>
              <p className="text-[11px] text-[#a1a8b0] mt-0.5">
                إدارة اسم الدوري، حالة قواعد البيانات والكاش الفوري للموبايل
              </p>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={onPurgeCache}
              className="inline-flex items-center gap-1.5 px-4 h-9 rounded-xl bg-white/10 hover:bg-[#94CB25] hover:text-black font-black transition cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>تفريغ كل كاش الـ Edge و Redis</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl bg-black/70 border border-white/10 p-3.5 flex items-center justify-between">
              <span className="font-bold text-[#d1d5db]">قاعدة بيانات Supabase + Realtime</span>
              <span
                className={`px-2.5 py-0.5 rounded-full font-black ${
                  supabaseReady ? 'bg-[#94CB25]/15 text-[#94CB25]' : 'bg-amber-400/15 text-amber-300'
                }`}
              >
                {supabaseReady ? 'متصل ونشط' : 'وضع Demo'}
              </span>
            </div>
            <div className="rounded-xl bg-black/70 border border-white/10 p-3.5 flex items-center justify-between">
              <span className="font-bold text-[#d1d5db]">ذاكرة الكاش Upstash Redis</span>
              <span
                className={`px-2.5 py-0.5 rounded-full font-black ${
                  redisReady ? 'bg-[#94CB25]/15 text-[#94CB25]' : 'bg-white/10 text-[#a1a8b0]'
                }`}
              >
                {redisReady ? 'مفعل (Sub-ms)' : 'احتياطي الذاكرة'}
              </span>
            </div>
          </div>

          <form onSubmit={handleSaveLeagueIdentity} className="grid sm:grid-cols-4 gap-2.5 pt-2 border-t border-white/10">
            <input
              value={leagueTitle}
              onChange={(e) => setLeagueTitle(e.target.value)}
              placeholder="الاسم الرسمي للدوري (مثال: دوري FOOT7 السباعي — مصر)"
              className="sm:col-span-3 h-10 rounded-xl bg-black border border-white/15 px-3 outline-none focus:border-[#94CB25]"
              required
            />
            <button
              type="submit"
              disabled={busy}
              className="h-10 rounded-xl bg-[#94CB25] text-black font-black hover:brightness-110 transition cursor-pointer"
            >
              حفظ اسم الدوري
            </button>
          </form>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-4 text-xs">
      {/* Current Signed-In Account Card */}
      <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-[#94CB25]/15 border border-[#94CB25]/40 text-[#94CB25] flex items-center justify-center shrink-0">
            <UserCheck className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-black text-white truncate">
                {adminProfile?.fullName || 'مشرف FOOT7'}
              </h2>
              <span className={`px-2.5 py-0.5 rounded-full border text-[10px] font-black ${roleMeta.badgeCls}`}>
                {roleMeta.shortLabel}
              </span>
            </div>
            <div className="text-[#a1a8b0] mt-0.5 truncate" dir="ltr">
              {adminProfile?.email ?? 'demo@foot7.local'}
            </div>
            {adminProfile?.jobTitle ? (
              <div className="text-[11px] text-[#94CB25] font-bold mt-0.5">
                {adminProfile.jobTitle}
              </div>
            ) : null}
          </div>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-1.5 px-4 h-9 rounded-xl bg-red-500/10 border border-red-500/25 text-red-400 hover:bg-red-500/20 font-extrabold transition cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>تسجيل الخروج</span>
        </button>
      </div>

      {/* Granted Permissions Overview */}
      <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-4 space-y-2.5">
        <div className="font-black text-white flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#94CB25]" />
          <span>صلاحيات حسابك ({roleMeta.label})</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {roleMeta.permissions.map((perm) => (
            <span
              key={perm}
              className="px-2.5 py-1 rounded-lg bg-black border border-white/10 text-[11px] font-bold text-[#d1d5db]"
            >
              ✓ {perm}
            </span>
          ))}
        </div>
      </div>

      {/* Edit Account & Change Password Form */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-5 space-y-5"
      >
        <div className="space-y-3">
          <h3 className="text-sm font-black text-white">تعديل بيانات الحساب الشخصي</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[#a1a8b0] mb-1">الاسم الكامل</label>
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="w-full h-10 rounded-xl bg-black border border-white/15 px-3 outline-none focus:border-[#94CB25]"
              />
            </div>
            <div>
              <label className="block text-[#a1a8b0] mb-1">المسمى الوظيفي (اختياري)</label>
              <input
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="مثال: مدير البطولة"
                className="w-full h-10 rounded-xl bg-black border border-white/15 px-3 outline-none focus:border-[#94CB25]"
              />
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-white/10 space-y-3">
          <h3 className="text-sm font-black text-white flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#94CB25]" />
            <span>تغيير كلمة المرور (اختياري)</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[#a1a8b0] mb-1">كلمة المرور الحالية</label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-10 rounded-xl bg-black border border-white/15 px-3 outline-none focus:border-[#94CB25]"
              />
            </div>
            <div>
              <label className="block text-[#a1a8b0] mb-1">كلمة المرور الجديدة</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="8 أحرف على الأقل"
                className="w-full h-10 rounded-xl bg-black border border-white/15 px-3 outline-none focus:border-[#94CB25]"
              />
            </div>
            <div>
              <label className="block text-[#a1a8b0] mb-1">تأكيد كلمة المرور الجديدة</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-10 rounded-xl bg-black border border-white/15 px-3 outline-none focus:border-[#94CB25]"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={busy || savingAccount}
            className="inline-flex items-center gap-1.5 px-6 h-10 rounded-xl bg-[#94CB25] text-black font-black hover:brightness-110 disabled:opacity-50 transition cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>{savingAccount ? 'جاري الحفظ...' : 'حفظ إعدادات الحساب'}</span>
          </button>
        </div>
      </form>
    </section>
  );
}
