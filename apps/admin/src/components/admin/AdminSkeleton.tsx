export function AdminSkeleton() {
  return (
    <div className="min-h-screen bg-[#050706] text-white flex flex-col overflow-x-clip" dir="rtl">
      <header className="h-14 border-b border-white/[0.08] bg-[#080b09] px-4 lg:px-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-5 w-20 rounded bg-white/[0.08] animate-pulse" />
          <div className="h-4 w-12 rounded bg-[#94CB25]/20 animate-pulse" />
        </div>
        <div className="flex items-center gap-2">
          <div className="hidden sm:block h-8 w-24 rounded-lg bg-white/[0.05] animate-pulse" />
          <div className="h-8 w-8 rounded-lg bg-white/[0.05] animate-pulse" />
          <div className="h-8 w-16 rounded-lg bg-white/[0.05] animate-pulse" />
        </div>
      </header>

      <div className="hidden lg:flex h-11 border-b border-white/[0.08] bg-[#070908] px-6 items-center gap-4">
        {[0, 1, 2, 3, 4, 5, 6, 7].map((idx) => (
          <div key={idx} className="h-4 w-20 rounded bg-white/[0.06] animate-pulse" />
        ))}
      </div>

      <main className="flex-1 w-full max-w-[1400px] mx-auto p-3 pb-32 sm:p-4 sm:pb-32 lg:p-6 lg:pb-6 space-y-4">
        <div className="h-12 rounded-xl bg-[#0c100e] border border-white/[0.07] animate-pulse" />
        <div className="h-80 rounded-xl bg-[#0c100e] border border-white/[0.07] animate-pulse" />
      </main>

      <div className="lg:hidden fixed bottom-0 inset-x-0 bg-[#080b09]/95 border-t border-white/[0.08] p-1.5 grid grid-cols-4 gap-1">
        {[0, 1, 2, 3, 4, 5, 6, 7].map((idx) => (
          <div key={idx} className="h-11 rounded-lg bg-white/[0.05] animate-pulse" />
        ))}
      </div>
    </div>
  );
}
