'use client';

import { useEffect, useMemo, useState } from 'react';
import { Download, Pencil, Plus, RefreshCw, Search, Shield, Trash2, Users, X } from 'lucide-react';
import type {
  Club,
  FanProfile,
  LeagueGroup,
  LeagueStats,
  MatchRecord,
  NewsArticle
} from '@/lib/types';
import { ConfirmModal, MediaUploadBox } from './UiHelpers';
import type { MutateFn } from './shared';

export function NewsTab({
  subPage = 'list',
  onSubPageChange,
  news,
  setNews,
  clubs,
  busy,
  apiMutate,
  notify
}: {
  subPage?: 'list' | 'create';
  onSubPageChange?: (next: 'list' | 'create') => void;
  news: NewsArticle[];
  setNews: React.Dispatch<React.SetStateAction<NewsArticle[]>>;
  clubs: Club[];
  busy: boolean;
  apiMutate: MutateFn;
  notify: (msg: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(subPage === 'create');
  const [newsTitle, setNewsTitle] = useState('');
  const [newsExcerpt, setNewsExcerpt] = useState('');
  const [newsFullBody, setNewsFullBody] = useState('');
  const [newsClubId, setNewsClubId] = useState('');
  const [newsBadge, setNewsBadge] = useState('مميز');
  const [newsTag, setNewsTag] = useState('#FOOT7_League');
  const [newsImageUrl, setNewsImageUrl] = useState<string | null>(null);
  const [editing, setEditing] = useState<NewsArticle | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<NewsArticle | null>(null);

  useEffect(() => {
    setShowCreate(subPage === 'create');
  }, [subPage]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return news.filter(
      (n) => !q || n.title.toLowerCase().includes(q) || n.badge.toLowerCase().includes(q)
    );
  }, [news, search]);

  async function handleCreateNews(e: React.FormEvent) {
    e.preventDefault();
    if (newsTitle.trim().length < 2 || newsExcerpt.trim().length < 2) {
      notify('يرجى كتابة عنوان الخبر ونصه (حرفين على الأقل)');
      return;
    }
    const out = await apiMutate<{ article: NewsArticle }>('/api/admin/news', 'POST', {
      slug: `news-${Date.now()}`,
      club_id: newsClubId || null,
      badge: newsBadge.trim() || 'مميز',
      tag: newsTag.trim() || '#FOOT7_League',
      title: newsTitle.trim(),
      excerpt: newsExcerpt.trim(),
      full_body: newsFullBody.trim() || newsExcerpt.trim(),
      image_url: newsImageUrl
    });
    if (out?.article) {
      setNews((prev) => [out.article, ...prev]);
      setNewsTitle('');
      setNewsExcerpt('');
      setNewsFullBody('');
      setNewsImageUrl(null);
      setShowCreate(false);
      onSubPageChange?.('list');
      notify('تم نشر الخبر وتفريغ كاش الرئيسية');
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const out = await apiMutate<{ article: NewsArticle }>('/api/admin/news', 'PATCH', {
      id: editing.id,
      club_id: editing.club_id || null,
      badge: editing.badge,
      tag: editing.tag,
      title: editing.title,
      excerpt: editing.excerpt,
      full_body: editing.full_body,
      image_url: editing.image_url
    });
    if (out?.article) {
      setNews((prev) => prev.map((n) => (n.id === editing.id ? out.article : n)));
      setEditing(null);
      notify('تم تحديث الخبر وتفريغ الكاش');
    }
  }

  async function confirmDeleteNews() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    const out = await apiMutate<{ deleted: boolean }>(`/api/admin/news?id=${target.id}`, 'DELETE');
    if (out?.deleted) {
      setNews((prev) => prev.filter((n) => n.id !== target.id));
      setDeleteTarget(null);
      notify('تم حذف الخبر وتفريغ كاش الرئيسية');
    }
  }

  return (
    <section className="space-y-3.5">
      {/* Compact System Page Header + Toolbar */}
      <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-sm font-black text-white">الأخبار والتغطية ({filtered.length})</h1>
          <p className="text-[11px] text-[#6c737c] mt-0.5">
            نشر وتحديث الأخبار الظاهرة في الرئيسية داخل تطبيق الموبايل
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 text-[#6c737c] absolute right-2.5 top-2.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث بالعنوان أو التصنيف..."
              className="w-full h-8 pr-8 pl-3 rounded-lg bg-[#050706] border border-white/[0.08] text-xs outline-none focus:border-[#94CB25]"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              const next = !showCreate;
              setShowCreate(next);
              onSubPageChange?.(next ? 'create' : 'list');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 h-8 rounded-lg bg-[#94CB25] text-black text-xs font-black hover:brightness-110 transition cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showCreate ? 'إغلاق المحرر' : 'إضافة خبر'}</span>
          </button>
        </div>
      </div>

      {showCreate ? (
        <form
          onSubmit={handleCreateNews}
          className="rounded-lg bg-[#080b09] border border-[#94CB25]/35 p-4 space-y-3 text-xs"
        >
          <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
            <span className="font-black text-white">إنشاء خبر جديد</span>
            <button
              type="button"
              onClick={() => {
                setShowCreate(false);
                onSubPageChange?.('list');
              }}
              className="text-[#6c737c] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid sm:grid-cols-3 gap-2.5">
            <select
              value={newsClubId}
              onChange={(e) => setNewsClubId(e.target.value)}
              className="h-9 rounded-lg bg-[#050706] border border-white/[0.08] px-3 outline-none focus:border-[#94CB25]"
            >
              <option value="">عام — أخبار الدوري</option>
              {clubs.map((c) => (
                <option key={c.id} value={c.id}>{c.name_ar}</option>
              ))}
            </select>
            <input
              value={newsBadge}
              onChange={(e) => setNewsBadge(e.target.value)}
              placeholder="الشارة (مميز / عاجل)"
              className="h-9 rounded-lg bg-[#050706] border border-white/[0.08] px-3 outline-none focus:border-[#94CB25]"
            />
            <input
              value={newsTag}
              onChange={(e) => setNewsTag(e.target.value)}
              placeholder="الوسم (#FOOT7_League)"
              className="h-9 rounded-lg bg-[#050706] border border-white/[0.08] px-3 outline-none focus:border-[#94CB25]"
            />
          </div>
          <input
            value={newsTitle}
            onChange={(e) => setNewsTitle(e.target.value)}
            placeholder="عنوان الخبر الرئيسي *"
            className="w-full h-9 rounded-lg bg-[#050706] border border-white/[0.08] px-3 outline-none focus:border-[#94CB25]"
            required
          />
          <textarea
            value={newsExcerpt}
            onChange={(e) => setNewsExcerpt(e.target.value)}
            placeholder="ملخص الخبر (يظهر في القائمة) *"
            rows={2}
            className="w-full rounded-lg bg-[#050706] border border-white/[0.08] p-3 outline-none focus:border-[#94CB25]"
            required
          />
          <textarea
            value={newsFullBody}
            onChange={(e) => setNewsFullBody(e.target.value)}
            placeholder="التفاصيل الكاملة للخبر داخل صفحة الخبر (اختياري)..."
            rows={3}
            className="w-full rounded-lg bg-[#050706] border border-white/[0.08] p-3 outline-none focus:border-[#94CB25]"
          />
          <MediaUploadBox
            label="صورة غلاف الخبر (اختياري)"
            bucket="news-images"
            value={newsImageUrl}
            onChange={setNewsImageUrl}
            onError={notify}
          />
          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={busy}
              className="px-4 h-9 rounded-lg bg-[#94CB25] text-black font-black cursor-pointer"
            >
              نشر الخبر الآن
            </button>
          </div>
        </form>
      ) : null}

      {/* Structured System News Table (Desktop) + Touch Cards (Phone) */}
      <div className="rounded-lg bg-[#080b09] border border-white/[0.08] overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2.5 text-xs">
            <p className="font-black text-white text-sm">لا توجد أخبار منشورة حالياً</p>
            <p className="text-[#6c737c]">
              اضغط على &quot;إضافة خبر&quot; لنشر أول خبر في الصفحة الرئيسية لتطبيق الموبايل.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Touch Cards (Zero horizontal scroll) */}
            <div className="md:hidden divide-y divide-white/[0.07]">
              {filtered.map((n) => (
                <div key={`mob-news-${n.id}`} className="p-3.5 space-y-2.5">
                  <div className="flex items-start gap-3">
                    {n.image_url ? (
                      <img
                        src={n.image_url}
                        alt={n.title}
                        className="w-16 h-12 rounded-md object-cover border border-white/10 shrink-0 bg-black"
                      />
                    ) : (
                      <div className="w-16 h-12 rounded-md bg-[#0f1310] border border-white/[0.08] flex items-center justify-center text-[10px] font-bold text-[#6c737c] shrink-0">
                        بدون
                      </div>
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded bg-[#94CB25]/12 border border-[#94CB25]/30 text-[10px] font-black text-[#94CB25]">
                          {n.badge}
                        </span>
                        <span className="text-[10px] text-[#6c737c] font-bold" dir="ltr">
                          {n.tag}
                        </span>
                      </div>
                      <div className="font-black text-xs text-white leading-5">{n.title}</div>
                      <p className="text-[11px] text-[#a1a8b0] line-clamp-2 leading-4">
                        {n.excerpt}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setEditing(n)}
                      className="flex-1 h-9 px-3 rounded-lg bg-white/[0.06] hover:bg-white/12 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5 text-[#94CB25]" />
                      <span>تعديل الخبر</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setDeleteTarget(n)}
                      className="w-9 h-9 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 flex items-center justify-center cursor-pointer shrink-0"
                      title="حذف الخبر"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop System Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs text-right min-w-[620px]">
                <thead className="bg-[#0b0f0c] text-[#a1a8b0] border-b border-white/[0.08]">
                  <tr>
                    <th className="py-2.5 px-3.5 font-extrabold">الخبر</th>
                    <th className="py-2.5 px-3.5 font-extrabold w-36">التصنيف</th>
                    <th className="py-2.5 px-3.5 font-extrabold w-28">الوسم</th>
                    <th className="py-2.5 px-3.5 font-extrabold w-28 text-left">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {filtered.map((n) => (
                    <tr key={n.id} className="hover:bg-white/[0.025] transition">
                      <td className="py-3 px-3.5">
                        <div className="flex items-center gap-3 min-w-0">
                          {n.image_url ? (
                            <img
                              src={n.image_url}
                              alt={n.title}
                              className="w-14 h-10 rounded-md object-cover border border-white/10 shrink-0 bg-black"
                            />
                          ) : (
                            <div className="w-14 h-10 rounded-md bg-[#0f1310] border border-white/[0.08] flex items-center justify-center text-[10px] font-bold text-[#6c737c] shrink-0">
                              بدون
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="font-black text-white truncate">{n.title}</div>
                            <div className="text-[11px] text-[#a1a8b0] truncate max-w-md mt-0.5">
                              {n.excerpt}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3.5">
                        <span className="inline-flex px-2 py-0.5 rounded bg-[#94CB25]/12 border border-[#94CB25]/30 text-[10.5px] font-black text-[#94CB25]">
                          {n.badge}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 text-[11px] text-[#6c737c] font-bold" dir="ltr">
                        {n.tag}
                      </td>
                      <td className="py-3 px-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setEditing(n)}
                            className="h-7 px-2.5 rounded-md bg-white/[0.06] hover:bg-white/12 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                            title="تعديل الخبر"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>تعديل</span>
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setDeleteTarget(n)}
                            className="w-7 h-7 rounded-md bg-red-500/10 text-red-400 hover:bg-red-500/20 flex items-center justify-center cursor-pointer"
                            title="حذف الخبر"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {editing ? (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-lg rounded-2xl bg-[#0b0d0b] border border-[#94CB25]/40 p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-black text-sm">تعديل الخبر</h3>
              <button type="button" onClick={() => setEditing(null)} className="text-[#a1a8b0]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <MediaUploadBox
              label="صورة غلاف الخبر"
              bucket="news-images"
              value={editing.image_url}
              onChange={(url) => setEditing({ ...editing, image_url: url })}
              onError={notify}
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                value={editing.club_id ?? ''}
                onChange={(e) => setEditing({ ...editing, club_id: e.target.value || null })}
                className="h-9 rounded-xl bg-black border border-white/10 px-3 text-xs outline-none focus:border-[#94CB25]"
              >
                <option value="">عام — أخبار الدوري</option>
                {clubs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name_ar}
                  </option>
                ))}
              </select>
              <input
                value={editing.badge}
                onChange={(e) => setEditing({ ...editing, badge: e.target.value })}
                placeholder="الشارة"
                className="h-9 rounded-xl bg-black border border-white/10 px-3 text-xs"
              />
              <input
                value={editing.tag}
                onChange={(e) => setEditing({ ...editing, tag: e.target.value })}
                placeholder="الوسم"
                className="h-9 rounded-xl bg-black border border-white/10 px-3 text-xs"
              />
            </div>
            <input
              value={editing.title}
              onChange={(e) => setEditing({ ...editing, title: e.target.value })}
              placeholder="العنوان"
              className="w-full h-9 rounded-xl bg-black border border-white/10 px-3 text-xs"
            />
            <input
              value={editing.excerpt}
              onChange={(e) => setEditing({ ...editing, excerpt: e.target.value })}
              placeholder="مقتطف الخبر (يظهر في القائمة)"
              className="w-full h-9 rounded-xl bg-black border border-white/10 px-3 text-xs"
            />
            <textarea
              rows={4}
              value={editing.full_body}
              onChange={(e) => setEditing({ ...editing, full_body: e.target.value })}
              placeholder="النص الكامل للخبر"
              className="w-full rounded-xl bg-black border border-white/10 p-3 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 h-9 rounded-xl bg-white/10 text-xs font-bold"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-5 h-9 rounded-xl bg-[#94CB25] text-black text-xs font-black"
              >
                حفظ التعديل
              </button>
            </div>
          </form>
        </div>
      ) : null}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="حذف الخبر"
        message={`هل أنت متأكد من حذف "${deleteTarget?.title ?? ''}"؟`}
        busy={busy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteNews}
      />
    </section>
  );
}

export function StatsTab({
  stats,
  setStats,
  groups,
  setGroups,
  clubs = [],
  matches = [],
  busy,
  apiMutate,
  notify,
  onPurgeCache
}: {
  stats: LeagueStats;
  setStats: React.Dispatch<React.SetStateAction<LeagueStats>>;
  groups: LeagueGroup[];
  setGroups: React.Dispatch<React.SetStateAction<LeagueGroup[]>>;
  clubs?: Club[];
  matches?: MatchRecord[];
  busy: boolean;
  apiMutate: MutateFn;
  notify: (msg: string) => void;
  onPurgeCache: () => void;
}) {
  const mainLeague = groups[0];
  const [leagueTitle, setLeagueTitle] = useState(
    mainLeague?.title ?? 'دوري FOOT7 السباعي — مصر'
  );

  async function handleSaveStats(e: React.FormEvent) {
    e.preventDefault();
    const out = await apiMutate<{ stats: LeagueStats }>('/api/admin/stats', 'PATCH', {
      total_goals: Number(stats.total_goals),
      avg_goals: Number(stats.avg_goals),
      clean_sheets: Number(stats.clean_sheets),
      yellow_cards: Number(stats.yellow_cards),
      red_cards: Number(stats.red_cards)
    });
    if (out?.stats) {
      setStats(out.stats);
      notify('تم تحديث إحصائيات الدوري وتفريغ الكاش');
    }
  }

  async function handleSaveLeagueIdentity(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = leagueTitle.trim();
    if (!trimmed) return;
    if (mainLeague?.id) {
      const out = await apiMutate<{ group: LeagueGroup }>('/api/admin/groups', 'PATCH', {
        id: mainLeague.id,
        title: trimmed
      });
      if (out?.group) {
        setGroups((prev) => prev.map((g) => (g.id === mainLeague.id ? out.group : g)));
        notify('تم تحديث اسم الدوري الرسمي وتفريغ الكاش');
      }
    } else {
      const out = await apiMutate<{ group: LeagueGroup }>('/api/admin/groups', 'POST', {
        slug: 'egypt-foot7',
        title: trimmed,
        teams_count_label: 'دوري موحّد',
        sort_order: 1
      });
      if (out?.group) {
        setGroups([out.group]);
        notify('تم حفظ هوية الدوري وتفريغ الكاش');
      }
    }
  }

  const activeClubsCount = clubs.filter((c) => c.is_active !== false).length;

  return (
    <section className="space-y-5">
      {/* League Global Stats */}
      <form
        onSubmit={handleSaveStats}
        className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-5 grid sm:grid-cols-3 gap-4"
      >
        <h2 className="sm:col-span-3 text-base font-black">تحديث إحصائيات الدوري العامة</h2>
        <div>
          <label className="block text-xs text-[#a1a8b0] mb-1">إجمالي الأهداف</label>
          <input
            type="number"
            value={stats.total_goals}
            onChange={(e) => setStats({ ...stats, total_goals: Number(e.target.value) })}
            className="w-full h-10 rounded-xl bg-black border border-white/10 px-3 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs text-[#a1a8b0] mb-1">متوسط الأهداف</label>
          <input
            type="number"
            step="0.01"
            value={stats.avg_goals}
            onChange={(e) => setStats({ ...stats, avg_goals: Number(e.target.value) })}
            className="w-full h-10 rounded-xl bg-black border border-white/10 px-3 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs text-[#a1a8b0] mb-1">شباك نظيفة</label>
          <input
            type="number"
            value={stats.clean_sheets}
            onChange={(e) => setStats({ ...stats, clean_sheets: Number(e.target.value) })}
            className="w-full h-10 rounded-xl bg-black border border-white/10 px-3 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs text-[#a1a8b0] mb-1">البطاقات الصفراء</label>
          <input
            type="number"
            value={stats.yellow_cards}
            onChange={(e) => setStats({ ...stats, yellow_cards: Number(e.target.value) })}
            className="w-full h-10 rounded-xl bg-black border border-white/10 px-3 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs text-[#a1a8b0] mb-1">البطاقات الحمراء</label>
          <input
            type="number"
            value={stats.red_cards}
            onChange={(e) => setStats({ ...stats, red_cards: Number(e.target.value) })}
            className="w-full h-10 rounded-xl bg-black border border-white/10 px-3 text-sm"
          />
        </div>
        <div className="sm:col-span-3">
          <button
            type="submit"
            disabled={busy}
            className="px-6 h-10 rounded-xl bg-[#94CB25] text-black font-black text-xs"
          >
            حفظ الإحصائيات + تفريغ كاش الدوري
          </button>
        </div>
      </form>

      {/* Unified Egyptian 7v7 League Settings */}
      <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-black flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#94CB25]" />
              <span>هوية الدوري المصري السباعي (دوري موحّد)</span>
            </h3>
            <p className="text-[11px] text-[#a1a8b0] mt-0.5">
              دوري واحد بدون مجاميع • {activeClubsCount} نادٍ نشط • {matches.length} مباراة مسجلة
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onPurgeCache}
            className="px-3.5 h-8 rounded-xl bg-white/10 hover:bg-white/15 text-[11px] font-bold flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#94CB25]" />
            <span>تفريغ كل كاش الـ Edge و Redis</span>
          </button>
        </div>

        <form onSubmit={handleSaveLeagueIdentity} className="grid sm:grid-cols-4 gap-2.5 text-xs">
          <input
            value={leagueTitle}
            onChange={(e) => setLeagueTitle(e.target.value)}
            placeholder="الاسم الرسمي للدوري (مثال: دوري FOOT7 السباعي — مصر)"
            className="sm:col-span-3 h-9 rounded-xl bg-black border border-white/10 px-3"
            required
          />
          <button
            type="submit"
            disabled={busy}
            className="h-9 rounded-xl bg-[#94CB25] text-black font-black"
          >
            حفظ اسم الدوري
          </button>
        </form>
      </div>
    </section>
  );
}

export function FansTab({
  subPage = 'accounts',
  fans,
  setFans,
  clubNameById,
  busy = false,
  apiMutate,
  notify
}: {
  subPage?: 'accounts' | 'insights';
  fans: FanProfile[];
  setFans?: React.Dispatch<React.SetStateAction<FanProfile[]>>;
  clubNameById: Map<string, string>;
  busy?: boolean;
  apiMutate?: MutateFn;
  notify?: (msg: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<FanProfile | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return fans.filter((f) => {
      const idStr = (f.email || f.phone || '').toLowerCase();
      return !q || f.full_name.toLowerCase().includes(q) || idStr.includes(q);
    });
  }, [fans, search]);

  const fanStats = useMemo(() => {
    const now = Date.now();
    const weekAgo = now - 7 * 24 * 60 * 60 * 1000;
    const recentWeek = fans.filter((f) => Date.parse(f.created_at) >= weekAgo).length;
    const withEmail = fans.filter((f) => Boolean(f.email)).length;
    return { total: fans.length, recentWeek, withEmail };
  }, [fans]);

  async function confirmDeleteFan() {
    if (!deleteTarget || !apiMutate) return;
    const target = deleteTarget;
    const out = await apiMutate<{ deleted: boolean }>(`/api/admin/fans?id=${target.id}`, 'DELETE');
    if (out?.deleted) {
      setFans?.((prev) => prev.filter((f) => f.id !== target.id));
      setDeleteTarget(null);
      notify?.(`تم حذف حساب المشجع ${target.full_name}`);
    }
  }

  function handleExportCsv() {
    const rows = [
      ['الاسم', 'البريد / المعرف', 'تاريخ التسجيل'],
      ...filtered.map((f) => [f.full_name, f.email || f.phone || '', f.created_at])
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

  if (subPage === 'insights') {
    return (
      <section className="space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-4">
            <div className="text-[#a1a8b0] font-bold">إجمالي المشجعين المسجلين</div>
            <div className="text-2xl font-black text-[#94CB25] mt-1 tabular-nums">{fanStats.total}</div>
          </div>
          <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-4">
            <div className="text-[#a1a8b0] font-bold">حسابات بالبريد الإلكتروني</div>
            <div className="text-2xl font-black text-white mt-1 tabular-nums">{fanStats.withEmail}</div>
          </div>
          <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-4">
            <div className="text-[#a1a8b0] font-bold">مسجلون خلال آخر 7 أيام</div>
            <div className="text-2xl font-black text-white mt-1 tabular-nums">{fanStats.recentWeek}</div>
          </div>
        </div>

        <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-4 space-y-2.5">
          <div className="font-black text-sm text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-[#94CB25]" />
            <span>أحدث المشجعين المنضمين للتطبيق</span>
          </div>
          {fans.slice(0, 8).length === 0 ? (
            <p className="text-[#a1a8b0]">لا توجد حسابات مشجعين مسجلة بعد.</p>
          ) : (
            <div className="divide-y divide-white/10">
              {fans.slice(0, 8).map((f) => (
                <div key={f.id} className="py-2 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-white">{f.full_name}</div>
                    <div className="text-[11px] text-[#a1a8b0]" dir="ltr">
                      {f.email || f.phone || '—'}
                    </div>
                  </div>
                  <span className="text-[11px] text-[#94CB25] font-bold">
                    {new Date(f.created_at).toLocaleDateString('ar-EG')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-black">
          سجل المشجعين وحسابات التطبيق ({filtered.length})
        </h2>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 text-[#6c737c] absolute right-3 top-3" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث بالاسم أو الإيميل..."
              className="w-full h-9 pr-8 pl-3 rounded-xl bg-black border border-white/10 text-xs outline-none focus:border-[#94CB25]"
            />
          </div>

          {filtered.length > 0 ? (
            <button
              type="button"
              onClick={handleExportCsv}
              className="flex items-center gap-1.5 px-3.5 h-9 rounded-xl bg-[#94CB25] text-black text-xs font-black cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تصدير CSV</span>
            </button>
          ) : null}
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="text-xs text-[#a1a8b0]">
          لا يوجد مشجعون مسجلون مطابقون حالياً. بمجرد التسجيل بالإيميل من تطبيق React Native سيظهر المشجعون هنا فوراً.
        </p>
      ) : (
        <div className="divide-y divide-white/10">
          {filtered.map((f) => (
            <div key={f.id} className="py-3 flex flex-wrap sm:flex-nowrap items-center justify-between text-xs gap-2">
              <div className="min-w-0">
                <div className="font-bold truncate">{f.full_name}</div>
                <div className="text-[#a1a8b0] truncate" dir="ltr">{f.email || f.phone || '—'}</div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <div className="text-left">
                  <span className="text-[#94CB25] font-bold">
                    {f.fav_club_id ? clubNameById.get(f.fav_club_id) ?? '—' : 'عضو مسجل'}
                  </span>
                  <div className="text-[10px] text-[#6c737c]">
                    {new Date(f.created_at).toLocaleDateString('ar-EG')}
                  </div>
                </div>
                {apiMutate ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setDeleteTarget(f)}
                    className="p-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 cursor-pointer"
                    title="حذف حساب المشجع"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="حذف حساب المشجع"
        message={`هل أنت متأكد من حذف حساب المشجع "${deleteTarget?.full_name ?? ''}"؟`}
        busy={busy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteFan}
      />
    </section>
  );
}
