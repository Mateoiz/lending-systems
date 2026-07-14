export default function Loading() {
  return (
    <div className="max-w-5xl mx-auto animate-pulse">
      <div className="h-8 w-40 bg-slate-200 dark:bg-white/10 rounded mb-2" />
      <div className="h-4 w-56 bg-slate-200 dark:bg-white/10 rounded mb-8" />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-5">
        <div className="lg:col-span-2 h-64 rounded-2xl bg-slate-200 dark:bg-white/5" />
        <div className="h-64 rounded-2xl bg-slate-200 dark:bg-white/5" />
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
        {[0, 1, 2, 3].map(i => (
          <div key={i} className="h-20 rounded-2xl bg-slate-200 dark:bg-white/5" />
        ))}
      </div>
    </div>
  )
}