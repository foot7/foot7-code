export function AdminSkeleton() {
  return (
    <div className="min-h-screen bg-black text-white flex flex-col overflow-x-clip" dir="rtl">
      <header className="bg-[#0b0d0b] border-b border-white/10">
        <div className="max-w-6xl mx-auto px-3.5 sm:px-6 py-3 space-y-3">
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

      <main className="flex-1 w-full max-w-6xl mx-auto p-3.5 sm:p-6 space-y-4">
        <div className="h-20 rounded-2xl bg-[#0b0d0b] border border-white/10 animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="h-44 rounded-2xl bg-[#0b0d0b] border border-white/10 animate-pulse"
            />
          ))}
        </div>
      </main>
    </div>
  );
}
