export type AdminRole = 'super_admin' | 'admin' | 'editor' | 'match_operator';

export type AdminSectionKey =
  | 'overview'
  | 'news'
  | 'players'
  | 'clubs'
  | 'matches'
  | 'about'
  | 'fans'
  | 'account'
  | 'staff';

export const ADMIN_ROLES: AdminRole[] = ['super_admin', 'admin', 'editor', 'match_operator'];

export const ADMIN_ROLE_META: Record<
  AdminRole,
  {
    label: string;
    shortLabel: string;
    description: string;
    badgeCls: string;
    permissions: string[];
  }
> = {
  super_admin: {
    label: 'مدير عام (Super Admin)',
    shortLabel: 'مدير عام',
    description: 'صلاحيات كاملة للنظام + إنشاء وإدارة حسابات الموظفين والأدوار',
    badgeCls: 'bg-[#94CB25]/20 border-[#94CB25]/50 text-[#94CB25]',
    permissions: [
      'متابعة الأرقام والإحصائيات',
      'إدارة الأخبار',
      'إدارة اللاعبين والانتقالات',
      'إدارة الأندية والترتيب',
      'إدارة المباريات والبث',
      'إدارة حسابات المشجعين',
      'إدارة الموظفين والحسابات الإدارية'
    ]
  },
  admin: {
    label: 'مدير تنفيذي (Admin)',
    shortLabel: 'مدير تنفيذي',
    description: 'إدارة تشغيلية كاملة للدوري والمباريات والفرق واللاعبين والأخبار والمشجعين',
    badgeCls: 'bg-sky-500/15 border-sky-400/40 text-sky-300',
    permissions: [
      'متابعة الأرقام والإحصائيات',
      'إدارة الأخبار',
      'إدارة اللاعبين والانتقالات',
      'إدارة الأندية والترتيب',
      'إدارة المباريات والبث',
      'إدارة حسابات المشجعين'
    ]
  },
  editor: {
    label: 'محرر محتوى (Editor)',
    shortLabel: 'محرر محتوى',
    description: 'نشر وتحديث الأخبار وتعديل بيانات اللاعبين والأندية والانتقالات',
    badgeCls: 'bg-violet-500/15 border-violet-400/40 text-violet-300',
    permissions: [
      'متابعة الأرقام',
      'إدارة الأخبار والتغطية',
      'إدارة اللاعبين والانتقالات',
      'إدارة الأندية'
    ]
  },
  match_operator: {
    label: 'مشرف مباريات (Operator)',
    shortLabel: 'مشرف مباريات',
    description: 'تشغيل المباريات المباشرة، العداد، الأحداث، والنتائج',
    badgeCls: 'bg-amber-500/15 border-amber-400/40 text-amber-300',
    permissions: [
      'متابعة الأرقام',
      'إدارة المباريات والبث المباشر',
      'احتساب النتائج والترتيب'
    ]
  }
};

export function normalizeAdminRole(raw?: string | null): AdminRole {
  if (raw === 'super_admin' || raw === 'admin' || raw === 'editor' || raw === 'match_operator') {
    return raw;
  }
  return 'admin';
}

export function canAccessAdminSection(role: AdminRole, section: AdminSectionKey): boolean {
  if (section === 'overview' || section === 'account') return true;
  if (section === 'staff') return role === 'super_admin';
  if (section === 'fans') return role === 'super_admin' || role === 'admin';
  if (section === 'news' || section === 'about') {
    return role === 'super_admin' || role === 'admin' || role === 'editor';
  }
  if (section === 'players' || section === 'clubs') {
    return role === 'super_admin' || role === 'admin' || role === 'editor';
  }
  if (section === 'matches') {
    return role === 'super_admin' || role === 'admin' || role === 'match_operator';
  }
  return false;
}
