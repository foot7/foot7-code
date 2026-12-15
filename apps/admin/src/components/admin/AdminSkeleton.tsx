export function AdminSkeleton() {
  return (
    <div className="min-h-screen bg-[#030504] text-white flex flex-col overflow-x-clip" dir="rtl">
      <header className="bg-[#080b09] border-b border-white/[0.08]">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 py-3 space-y-3">
          <div className="flex items-center justify-between">
            <div className="h-6 w-28 rounded-md bg-white/10 animate-pulse" />
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-white/5 animate-pulse" />
              <div className="w-16 h-9 rounded-xl bg-red-500/10 animate-pulse" />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className={`h-10 rounded-xl animate-pulse ${
                  i === 0 ? 'bg-[#94CB25]/25' : 'bg-white/5'
                }`}
              />
            ))}
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto p-3 sm:p-6 space-y-4">
        <div className="h-20 rounded-2xl bg-[#080b09] border border-white/[0.08] animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="rounded-[20px] bg-[#080b09] border border-white/10 overflow-hidden animate-pulse"
            >
              <div className="h-48 bg-white/[0.04]" />
              <div className="p-3.5 space-y-2.5">
                <div className="h-4 w-32 rounded bg-white/10" />
                <div className="h-3 w-24 rounded bg-white/5" />
                <div className="flex items-center justify-between pt-1">
                  <div className="h-4 w-20 rounded bg-[#94CB25]/25" />
                  <div className="w-9 h-9 rounded-full border-2 border-[#94CB25]/40" />
                </div>
              </div>
              <div className="h-[2.5px] w-3/5 mx-auto bg-[#94CB25]/35" />
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
