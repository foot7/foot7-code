export function AdminSkeleton() {
  return (
    <div className="min-h-screen bg-[#050706] text-white flex overflow-x-clip" dir="rtl">
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-l border-white/[0.08] bg-[#080b09]">
        <div className="h-14 px-4 border-b border-white/[0.08] flex items-center justify-between">
          <div className="h-5 w-24 rounded bg-white/10 animate-pulse" />
          <div className="h-4 w-12 rounded bg-[#94CB25]/20 animate-pulse" />
        </div>
        <div className="p-3 space-y-2 flex-1">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className={`h-9 rounded-lg animate-pulse ${
                i === 0 ? 'bg-[#94CB25]/20' : 'bg-white/[0.04]'
              }`}
            />
          ))}
        </div>
        <div className="p-3 border-t border-white/[0.08]">
          <div className="h-16 rounded-lg bg-white/[0.04] animate-pulse" />
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 border-b border-white/[0.08] bg-[#080b09] px-4 lg:px-6 flex items-center justify-between">
          <div className="h-4 w-44 rounded bg-white/10 animate-pulse" />
          <div className="flex items-center gap-2">
            <div className="h-8 w-24 rounded-lg bg-white/[0.05] animate-pulse" />
            <div className="h-8 w-8 rounded-lg bg-white/[0.05] animate-pulse" />
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-[1400px] w-full mx-auto space-y-4">
          <div className="h-14 rounded-lg bg-[#080b09] border border-white/[0.08] animate-pulse" />
          <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-4 space-y-3">
            {[0, 1, 2, 3, 4].map((r) => (
              <div key={r} className="h-10 rounded bg-white/[0.03] animate-pulse" />
            ))}
          </div>
        </main>
      </div>
    </div>
  );
}
