'use client';

import { useState } from 'react';
import { createBrowserClient } from '@supabase/ssr';

export default function AdminLoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (!url || !anon) {
        setError('متغيرات Supabase غير مضبوطة في .env.local — يمكنك معاينة لوحة التحكم من الرئيسية');
        setLoading(false);
        return;
      }

      const supabase = createBrowserClient(url, anon);
      const { error: signError } = await supabase.auth.signInWithPassword({ email, password });
      if (signError) {
        setError('البريد الإلكتروني أو كلمة المرور غير صحيحة');
      } else {
        const sessionRes = await fetch('/api/admin/session');
        if (!sessionRes.ok) {
          const json = await sessionRes.json().catch(() => ({}));
          await supabase.auth.signOut().catch(() => {});
          setError(
            typeof json.error === 'string'
              ? json.error
              : 'هذا الحساب لا يملك صلاحيات المشرف'
          );
          return;
        }
        window.location.href = '/';
      }
    } catch {
      setError('حدث خطأ أثناء تسجيل الدخول');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-black flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#0b0d0b] border border-white/10 p-7">
        <div className="flex flex-col items-center text-center gap-2 mb-6">
          <img
            src="/logo-dark-full.png"
            alt="FOOT7 League"
            className="h-14 w-auto object-contain mb-1"
          />
          <p className="text-xs text-[#a1a8b0]">
            تسجيل دخول المشرف لإدارة بيانات الدوري
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#a1a8b0] mb-1.5">البريد الإلكتروني</label>
            <input
              type="email"
              dir="ltr"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@foot7.eg"
              className="w-full h-11 rounded-xl bg-black border border-white/10 px-3 text-sm text-white focus:border-[#94CB25] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#a1a8b0] mb-1.5">كلمة المرور</label>
            <input
              type="password"
              dir="ltr"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full h-11 rounded-xl bg-black border border-white/10 px-3 text-sm text-white focus:border-[#94CB25] outline-none"
            />
          </div>

          {error ? (
            <div className="rounded-xl bg-red-500/15 border border-red-500/35 px-3 py-2 text-xs font-bold text-red-400">
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 rounded-xl bg-[#94CB25] text-black font-black text-sm hover:bg-[#a6db38] transition disabled:opacity-50"
          >
            {loading ? 'جارٍ التحقق...' : 'دخول للوحة الإدارة'}
          </button>
        </form>
      </div>
    </main>
  );
}
