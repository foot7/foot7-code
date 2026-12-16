export function AdminSkeleton() {
  return (
    <div className="min-h-screen bg-[#050706] text-white flex flex-col overflow-x-clip" dir="rtl">
      <header className="h-14 border-b border-white/[0.08] bg-[#080b09] px-4 lg:px-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-5 w-20 rounded bg-white/[0.08] animate-pulse" />
          <div className="h-4 w-12 rounded bg-[#94CB25]/20 animate-pulse" />
          <div className="hidden md:block h-6 w-28 rounded-full bg-white/[0.05] animate-pulse" />
        </div>
        <div className="flex items-center gap-2">
          <div className="hidden sm:block h-8 w-24 rounded-lg bg-white/[0.05] animate-pulse" />
          <div className="h-8 w-8 rounded-lg bg-white/[0.05] animate-pulse" />
          <div className="h-8 w-16 rounded-lg bg-white/[0.05] animate-pulse" />
        </div>
      </header>

      <div className="hidden lg:flex h-11 border-b border-white/[0.08] bg-[#070908] px-6 items-center justify-between">
        <div className="flex items-center gap-5">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="h-4 w-24 rounded bg-white/[0.06] animate-pulse" />
          ))}
        </div>
        <div className="h-4 w-64 rounded bg-white/[0.04] animate-pulse" />
      </div>

      <main className="flex-1 w-full max-w-[1400px] mx-auto p-3 pb-24 sm:p-4 sm:pb-24 lg:p-6 lg:pb-6 space-y-4">
        <div className="h-12 rounded-xl bg-[#0c100e] border border-white/[0.07] animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-24 rounded-xl bg-[#0c100e] border border-white/[0.07] animate-pulse"
            />
          ))}
        </div>
        <div className="h-80 rounded-xl bg-[#0c100e] border border-white/[0.07] animate-pulse" />
      </main>

      <div className="lg:hidden fixed bottom-0 inset-x-0 h-16 bg-[#080b09]/95 border-t border-white/[0.08] px-2 grid grid-cols-4 gap-1.5 items-center">
        {[0, 1, 2, 3].map((idx) => (
          <div key={idx} className="h-11 rounded-xl bg-white/[0.05] animate-pulse" />
        ))}
      </div>
    </div>
  );
}
