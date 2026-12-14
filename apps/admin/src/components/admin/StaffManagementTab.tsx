'use client';

import { useMemo, useState } from 'react';
import {
  Ban,
  Check,
  KeyRound,
  Plus,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users
} from 'lucide-react';
import {
  ADMIN_ROLES,
  ADMIN_ROLE_META,
  type AdminRole
} from '@/lib/roles';
import type { StaffMember } from '@/lib/types';
import { ConfirmModal } from './UiHelpers';
import type { MutateFn } from './shared';

export type StaffSubPage = 'directory' | 'roles';

interface StaffManagementTabProps {
  subPage: StaffSubPage;
  staff: StaffMember[];
  setStaff: React.Dispatch<React.SetStateAction<StaffMember[]>>;
  currentUserId: string;
  busy: boolean;
  apiMutate: MutateFn;
  notify: (msg: string) => void;
}

export function StaffManagementTab({
  subPage,
  staff,
  setStaff,
  currentUserId,
  busy,
  apiMutate,
  notify
}: StaffManagementTabProps) {
  const [showCreate, setShowCreate] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [role, setRole] = useState<AdminRole>('editor');

  const [resetTarget, setResetTarget] = useState<StaffMember | null>(null);
  const [resetPassword, setResetPassword] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<StaffMember | null>(null);

  const metrics = useMemo(() => {
    const active = staff.filter((m) => m.is_active).length;
    const supers = staff.filter((m) => m.role === 'super_admin' && m.is_active).length;
    return {
      total: staff.length,
      active,
      suspended: staff.length - active,
      supers
    };
  }, [staff]);

  async function handleCreateStaff(e: React.FormEvent) {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      notify('أدخل اسم الموظف (حرفين على الأقل)');
      return;
    }
    if (password.length < 8) {
      notify('كلمة المرور يجب أن تكون 8 أحرف على الأقل');
      return;
    }

    const out = await apiMutate<{ member: StaffMember; staff: StaffMember[] }>(
      '/api/admin/staff',
      'POST',
      {
        email: email.trim().toLowerCase(),
        password,
        full_name: fullName.trim(),
        job_title: jobTitle.trim(),
        role
      }
    );

    if (out?.staff) {
      setStaff(out.staff);
      setEmail('');
      setPassword('');
      setFullName('');
      setJobTitle('');
      setRole('editor');
      setShowCreate(false);
      notify(`تم إنشاء حساب الموظف "${out.member.full_name}" بصلاحية ${ADMIN_ROLE_META[out.member.role].shortLabel}`);
    }
  }

  async function handleUpdateStaff(
    member: StaffMember,
    patch: { role?: AdminRole; is_active?: boolean; new_password?: string },
    successMsg: string
  ) {
    const out = await apiMutate<{ staff: StaffMember[] }>('/api/admin/staff', 'PATCH', {
      user_id: member.user_id,
      ...patch
    });
    if (out?.staff) {
      setStaff(out.staff);
      notify(successMsg);
    }
  }

  async function handleSubmitResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!resetTarget || resetPassword.length < 8) {
      notify('كلمة المرور الجديدة 8 أحرف على الأقل');
      return;
    }
    await handleUpdateStaff(
      resetTarget,
      { new_password: resetPassword },
      `تمت إعادة تعيين كلمة مرور ${resetTarget.full_name}`
    );
    setResetTarget(null);
    setResetPassword('');
  }

  async function confirmDeleteStaff() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    const out = await apiMutate<{ deleted: boolean; staff: StaffMember[] }>(
      `/api/admin/staff?userId=${target.user_id}`,
      'DELETE'
    );
    if (out?.deleted) {
      setStaff(out.staff ?? staff.filter((m) => m.user_id !== target.user_id));
      setDeleteTarget(null);
      notify(`تم سحب صلاحيات وحذف حساب ${target.full_name}`);
    }
  }

  if (subPage === 'roles') {
    return (
      <section className="space-y-4 text-xs">
        <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-4 sm:p-5 space-y-2">
          <h2 className="text-base font-black text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#94CB25]" />
            <span>مصفوفة الأدوار والصلاحيات (RBAC)</span>
          </h2>
          <p className="text-[#a1a8b0]">
            توزيع الصلاحيات بين طاقم الإدارة لضمان حماية بيانات المنصة والحسابات الإدارية
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {ADMIN_ROLES.map((r) => {
            const meta = ADMIN_ROLE_META[r];
            const count = staff.filter((m) => m.role === r && m.is_active).length;
            return (
              <div
                key={r}
                className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`px-2.5 py-1 rounded-full border font-black ${meta.badgeCls}`}>
                    {meta.label}
                  </span>
                  <span className="text-[11px] font-bold text-[#a1a8b0]">
                    {count} حساب نشط
                  </span>
                </div>
                <p className="text-[#d1d5db] leading-relaxed">{meta.description}</p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {meta.permissions.map((perm) => (
                    <span
                      key={perm}
                      className="px-2.5 py-1 rounded-lg bg-black border border-white/10 text-[11px] font-bold text-white"
                    >
                      ✓ {perm}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-4 text-xs">
      {/* KPI Ribbon */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rounded-xl bg-[#0b0d0b] border border-white/10 p-3">
          <div className="text-[#a1a8b0] text-[11px] font-bold">إجمالي الموظفين</div>
          <div className="text-lg font-black text-white mt-0.5 tabular-nums">{metrics.total}</div>
        </div>
        <div className="rounded-xl bg-[#0b0d0b] border border-white/10 p-3">
          <div className="text-[#a1a8b0] text-[11px] font-bold">حسابات نشطة</div>
          <div className="text-lg font-black text-[#94CB25] mt-0.5 tabular-nums">{metrics.active}</div>
        </div>
        <div className="rounded-xl bg-[#0b0d0b] border border-white/10 p-3">
          <div className="text-[#a1a8b0] text-[11px] font-bold">موقوفة مؤقتاً</div>
          <div className="text-lg font-black text-amber-300 mt-0.5 tabular-nums">{metrics.suspended}</div>
        </div>
        <div className="rounded-xl bg-[#0b0d0b] border border-white/10 p-3">
          <div className="text-[#a1a8b0] text-[11px] font-bold">Super Admin</div>
          <div className="text-lg font-black text-white mt-0.5 tabular-nums">{metrics.supers}</div>
        </div>
      </div>

      {/* Header + Add Staff Button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-black text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-[#94CB25]" />
            <span>إدارة الموظفين والحسابات الإدارية</span>
          </h2>
          <p className="text-[11px] text-[#a1a8b0]">
            صلاحية حصرية للمدير العام (Super Admin) لإنشاء وتعديل وإيقاف حسابات الإدارة
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 h-9 rounded-xl bg-[#94CB25] text-black font-black hover:brightness-110 transition cursor-pointer"
        >
          {showCreate ? <Plus className="w-4 h-4 rotate-45" /> : <UserPlus className="w-4 h-4" />}
          <span>{showCreate ? 'إغلاق النموذج' : 'إضافة موظف جديد'}</span>
        </button>
      </div>

      {/* Create Staff Form */}
      {showCreate ? (
        <form
          onSubmit={handleCreateStaff}
          className="rounded-2xl bg-[#0b0d0b] border border-[#94CB25]/40 p-4 sm:p-5 space-y-3"
        >
          <div className="font-black text-sm text-[#94CB25]">
            إنشاء حساب إداري جديد (مفعّل فوراً للدخول)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-[#a1a8b0] mb-1">الاسم الكامل *</label>
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="مثال: كريم عادل"
                required
                className="w-full h-10 rounded-xl bg-black border border-white/15 px-3 outline-none focus:border-[#94CB25]"
              />
            </div>
            <div>
              <label className="block text-[#a1a8b0] mb-1">البريد الإلكتروني *</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="staff@foot7.com"
                required
                dir="ltr"
                className="w-full h-10 rounded-xl bg-black border border-white/15 px-3 text-left outline-none focus:border-[#94CB25]"
              />
            </div>
            <div>
              <label className="block text-[#a1a8b0] mb-1">كلمة المرور *</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="8 أحرف على الأقل"
                required
                className="w-full h-10 rounded-xl bg-black border border-white/15 px-3 outline-none focus:border-[#94CB25]"
              />
            </div>
            <div>
              <label className="block text-[#a1a8b0] mb-1">الدور والصلاحية</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as AdminRole)}
                className="w-full h-10 rounded-xl bg-black border border-white/15 px-3 font-bold outline-none focus:border-[#94CB25]"
              >
                {ADMIN_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ADMIN_ROLE_META[r].label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[#a1a8b0] mb-1">المسمى الوظيفي (اختياري)</label>
              <input
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="مثال: محرر أخبار"
                className="w-full h-10 rounded-xl bg-black border border-white/15 px-3 outline-none focus:border-[#94CB25]"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={busy}
                className="w-full h-10 rounded-xl bg-[#94CB25] text-black font-black hover:brightness-110 transition cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Check className="w-4 h-4" />
                  إنشاء وتفعيل الحساب
                </span>
              </button>
            </div>
          </div>
        </form>
      ) : null}

      {/* Staff Accounts Directory */}
      <div className="space-y-2.5">
        {staff.length === 0 ? (
          <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-6 text-center text-[#a1a8b0]">
            لا توجد حسابات إدارية مسجلة حالياً
          </div>
        ) : (
          staff.map((m) => {
            const isSelf = m.user_id === currentUserId;
            const roleMeta = ADMIN_ROLE_META[m.role];
            return (
              <div
                key={m.user_id}
                className={`rounded-2xl bg-[#0b0d0b] border border-white/10 p-4 space-y-3 ${
                  !m.is_active ? 'opacity-65 border-amber-500/25' : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-black text-white">{m.full_name}</span>
                      <span className={`px-2 py-0.5 rounded-full border text-[10px] font-black ${roleMeta.badgeCls}`}>
                        {roleMeta.shortLabel}
                      </span>
                      {isSelf ? (
                        <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-bold text-[#94CB25]">
                          حسابك الحالي
                        </span>
                      ) : null}
                      {!m.is_active ? (
                        <span className="px-2 py-0.5 rounded-full bg-red-500/15 text-[10px] font-black text-red-300">
                          موقوف
                        </span>
                      ) : null}
                    </div>
                    <div className="text-[#a1a8b0] mt-0.5" dir="ltr">
                      {m.email}
                    </div>
                    <div className="text-[10px] text-[#6c737c] mt-0.5 flex flex-wrap gap-2">
                      {m.job_title ? <span>{m.job_title}</span> : null}
                      <span>
                        آخر دخول:{' '}
                        {m.last_sign_in_at
                          ? new Date(m.last_sign_in_at).toLocaleDateString('ar-EG')
                          : 'لم يسجل بعد'}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      disabled={busy || isSelf}
                      value={m.role}
                      onChange={(e) =>
                        void handleUpdateStaff(
                          m,
                          { role: e.target.value as AdminRole },
                          `تم تغيير دور ${m.full_name} إلى ${
                            ADMIN_ROLE_META[e.target.value as AdminRole].shortLabel
                          }`
                        )
                      }
                      className="h-9 rounded-xl bg-black border border-white/15 px-2.5 font-bold disabled:opacity-50 outline-none focus:border-[#94CB25]"
                      title={isSelf ? 'لا يمكنك تغيير دورك بنفسك' : 'تغيير الدور الوظيفي'}
                    >
                      {ADMIN_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {ADMIN_ROLE_META[r].shortLabel}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setResetTarget(m);
                        setResetPassword('');
                      }}
                      className="inline-flex items-center gap-1 px-3 h-9 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 font-bold cursor-pointer"
                      title="إعادة تعيين كلمة المرور"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-[#94CB25]" />
                      <span>كلمة المرور</span>
                    </button>

                    {!isSelf ? (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void handleUpdateStaff(
                              m,
                              { is_active: !m.is_active },
                              m.is_active
                                ? `تم إيقاف حساب ${m.full_name}`
                                : `تمت إعادة تفعيل حساب ${m.full_name}`
                            )
                          }
                          className={`inline-flex items-center gap-1 px-3 h-9 rounded-xl border font-bold cursor-pointer ${
                            m.is_active
                              ? 'bg-amber-500/10 border-amber-500/25 text-amber-300 hover:bg-amber-500/20'
                              : 'bg-[#94CB25]/15 border-[#94CB25]/40 text-[#94CB25]'
                          }`}
                        >
                          {m.is_active ? (
                            <>
                              <Ban className="w-3.5 h-3.5" />
                              <span>إيقاف</span>
                            </>
                          ) : (
                            <>
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>تفعيل</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setDeleteTarget(m)}
                          className="p-2 rounded-xl bg-red-500/10 text-red-400 hover:bg-red-500/20 cursor-pointer"
                          title="حذف الحساب الإداري"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Reset Staff Password Inline Modal */}
      {resetTarget ? (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitResetPassword}
            className="w-full max-w-md rounded-2xl bg-[#0b0d0b] border border-[#94CB25]/40 p-5 space-y-4"
          >
            <div className="flex items-center gap-2 text-sm font-black text-white">
              <ShieldAlert className="w-4 h-4 text-[#94CB25]" />
              <span>إعادة تعيين كلمة مرور: {resetTarget.full_name}</span>
            </div>
            <div>
              <label className="block text-[#a1a8b0] mb-1">كلمة المرور الجديدة *</label>
              <input
                type="password"
                value={resetPassword}
                onChange={(e) => setResetPassword(e.target.value)}
                placeholder="8 أحرف على الأقل"
                required
                className="w-full h-10 rounded-xl bg-black border border-white/15 px-3 outline-none focus:border-[#94CB25]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="px-4 h-9 rounded-xl bg-white/10 font-bold"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-5 h-9 rounded-xl bg-[#94CB25] text-black font-black"
              >
                حفظ كلمة المرور
              </button>
            </div>
          </form>
        </div>
      ) : null}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="سحب صلاحية وحذف الموظف"
        message={`هل أنت متأكد من حذف حساب "${deleteTarget?.full_name ?? ''}" (${deleteTarget?.email ?? ''}) من الإدارة؟`}
        busy={busy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteStaff}
      />
    </section>
  );
}
