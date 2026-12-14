'use client';

import { useState } from 'react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';

export default function AdminLoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      setError('أدخل البريد الإلكتروني وكلمة المرور');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/admin/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalizedEmail, password })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          typeof json.error === 'string'
            ? json.error
            : 'البريد الإلكتروني أو كلمة المرور غير صحيحة'
        );
        return;
      }

      window.location.replace('/');
    } catch {
      setError('تعذر الاتصال بالخادم، حاول مرة أخرى');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative min-h-screen bg-black flex flex-col items-center justify-center px-5 py-10 overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-44 left-1/2 -translate-x-1/2 h-[380px] w-[540px] rounded-full bg-[#94CB25]/[0.07] blur-[110px]"
      />

      <div className="relative w-full max-w-[360px]">
        <div className="flex flex-col items-center text-center mb-8">
          <img
            src="/logo-dark-full.png"
            alt="FOOT7 League"
            className="h-14 w-auto object-contain mb-4"
          />
          <h1 className="text-xl font-extrabold tracking-tight text-white">
            تسجيل الدخول
          </h1>
          <p className="mt-1 text-xs text-white/45">
            لوحة إدارة دوري FOOT7
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="admin-email"
              className="block text-[11px] font-semibold text-white/60 pr-1"
            >
              البريد الإلكتروني
            </label>
            <input
              id="admin-email"
              type="email"
              dir="ltr"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full h-12 rounded-2xl bg-white/[0.04] border border-white/[0.09] px-4 text-sm text-white placeholder:text-white/25 focus:bg-white/[0.06] focus:border-[#94CB25]/70 focus:ring-2 focus:ring-[#94CB25]/15 outline-none transition"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="admin-password"
              className="block text-[11px] font-semibold text-white/60 pr-1"
            >
              كلمة المرور
            </label>
            <div className="relative" dir="ltr">
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-12 rounded-2xl bg-white/[0.04] border border-white/[0.09] pl-4 pr-11 text-sm text-white placeholder:text-white/25 focus:bg-white/[0.06] focus:border-[#94CB25]/70 focus:ring-2 focus:ring-[#94CB25]/15 outline-none transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-white/40 hover:text-white/80 transition"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error ? (
            <div
              role="alert"
              className="rounded-2xl bg-red-500/10 border border-red-500/25 px-3.5 py-2.5 text-xs font-semibold text-red-400 text-center"
            >
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 mt-2 rounded-2xl bg-[#94CB25] text-black font-extrabold text-sm hover:bg-[#a4db35] active:scale-[0.99] transition shadow-[0_8px_28px_rgba(148,203,37,0.2)] disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>جاري الدخول...</span>
              </>
            ) : (
              <span>دخول</span>
            )}
          </button>
        </form>
      </div>
    </main>
  );
}
