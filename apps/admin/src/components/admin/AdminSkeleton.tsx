export function AdminSkeleton() {
  return (
    <div className="min-h-screen bg-[#050706] text-white flex overflow-x-clip" dir="rtl">
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-l border-white/[0.08] bg-[#080b09]">
        <div className="h-14 px-4 border-b border-white/[0.08] flex items-center gap-2">
          <div className="h-5 w-20 rounded bg-white/[0.08] animate-pulse" />
          <div className="h-4 w-12 rounded bg-[#94CB25]/20 animate-pulse" />
        </div>
        <div className="flex-1 p-3 space-y-2">
          {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((idx) => (
            <div key={idx} className="h-10 rounded-lg bg-white/[0.05] animate-pulse" />
          ))}
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 border-b border-white/[0.08] bg-[#080b09] px-4 lg:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="lg:hidden h-8 w-8 rounded-lg bg-white/[0.06] animate-pulse" />
            <div className="h-4 w-36 rounded bg-white/[0.08] animate-pulse" />
          </div>
          <div className="flex items-center gap-2">
            <div className="hidden sm:block h-8 w-24 rounded-lg bg-white/[0.05] animate-pulse" />
            <div className="h-8 w-8 rounded-lg bg-white/[0.05] animate-pulse" />
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1400px] mx-auto p-3 sm:p-4 lg:p-6 space-y-4">
          <div className="h-12 rounded-xl bg-[#0c100e] border border-white/[0.07] animate-pulse" />
          <div className="h-80 rounded-xl bg-[#0c100e] border border-white/[0.07] animate-pulse" />
        </main>
      </div>
    </div>
  );
}
