export function AdminSkeleton() {
  return (
    <div className="min-h-screen bg-black text-white flex flex-col lg:flex-row overflow-x-clip" dir="rtl">
      {/* Mobile Header Skeleton */}
      <header className="lg:hidden bg-[#0b0d0b] border-b border-white/10 px-3.5 py-2.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/10 animate-pulse" />
            <div className="h-5 w-24 rounded-md bg-white/10 animate-pulse" />
          </div>
          <div className="h-6 w-20 rounded-full bg-[#94CB25]/20 animate-pulse" />
        </div>
        <div className="flex gap-1.5 overflow-hidden">
          {[0, 1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className={`h-8 rounded-xl animate-pulse shrink-0 w-24 ${
                i === 0 ? 'bg-[#94CB25]/25' : 'bg-white/5'
              }`}
            />
          ))}
        </div>
      </header>

      {/* Desktop Sidebar Skeleton */}
      <aside className="hidden lg:flex lg:w-68 bg-[#0b0d0b] border-l border-white/10 p-4 flex-col gap-5 shrink-0">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <div className="h-5 w-28 rounded-md bg-white/10 animate-pulse" />
            <div className="h-3 w-36 rounded-md bg-white/5 animate-pulse" />
          </div>
          <div className="h-6 w-16 rounded-full bg-[#94CB25]/20 animate-pulse" />
        </div>

        <div className="flex flex-col gap-2">
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className={`h-10 rounded-xl animate-pulse w-full ${
                i === 0 ? 'bg-[#94CB25]/25' : 'bg-white/5'
              }`}
            />
          ))}
        </div>

        <div className="mt-auto space-y-2.5">
          <div className="rounded-xl bg-black border border-white/10 p-3 space-y-2.5">
            <div className="h-3.5 w-32 rounded bg-white/10 animate-pulse" />
            <div className="h-3 w-full rounded bg-white/5 animate-pulse" />
            <div className="h-3 w-full rounded bg-white/5 animate-pulse" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="h-9 rounded-xl bg-white/5 animate-pulse" />
            <div className="h-9 rounded-xl bg-white/5 animate-pulse" />
          </div>
        </div>
      </aside>

      {/* Main Content Skeleton */}
      <main className="flex-1 min-w-0 p-3.5 sm:p-5 lg:p-7 max-w-6xl w-full mx-auto space-y-4 sm:space-y-5">
        {/* KPI Metric Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-3 sm:p-4 space-y-2.5"
            >
              <div className="h-3 w-20 sm:w-24 rounded bg-white/10 animate-pulse" />
              <div className="h-7 w-16 sm:w-20 rounded-md bg-[#94CB25]/20 animate-pulse" />
            </div>
          ))}
        </div>

        {/* Command Center Banner Skeleton */}
        <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-2">
            <div className="h-4 w-56 rounded bg-white/10 animate-pulse" />
            <div className="h-3 w-72 rounded bg-white/5 animate-pulse" />
          </div>
          <div className="flex gap-2">
            <div className="h-9 w-28 rounded-xl bg-[#94CB25]/25 animate-pulse" />
            <div className="h-9 w-28 rounded-xl bg-white/10 animate-pulse" />
            <div className="h-9 w-24 rounded-xl bg-white/10 animate-pulse" />
          </div>
        </div>

        {/* 3-Column Overview Cards Skeleton */}
        <div className="grid lg:grid-cols-3 gap-4">
          {[0, 1, 2].map((col) => (
            <div key={col} className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="h-4 w-28 rounded bg-white/10 animate-pulse" />
                <div className="h-3 w-16 rounded bg-[#94CB25]/20 animate-pulse" />
              </div>
              <div className="space-y-2.5 pt-1">
                {[0, 1, 2, 3].map((row) => (
                  <div key={row} className="flex items-center justify-between">
                    <div className="h-3.5 w-32 rounded bg-white/5 animate-pulse" />
                    <div className="h-3.5 w-10 rounded bg-[#94CB25]/20 animate-pulse" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
