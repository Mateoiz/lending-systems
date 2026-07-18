// src/app/(borrower)/loans/loading.tsx

// This skeleton intentionally mirrors the real page's structure 1:1 — same
// max-width, same section order (header → summary strip → hero bill card →
// upcoming list → loan table), same approximate heights. A skeleton that
// doesn't match its real content's dimensions causes a layout jump the
// instant data arrives, which reads as janky even if the shimmer itself is
// smooth. Every block below has a real counterpart in page.tsx.
export default function Loading() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading your loans"
      className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8"
    >
      {/* Screen-reader only — the shimmer itself conveys nothing to assistive tech */}
      <span className="sr-only">Loading your loans…</span>

      {/* Local styles: shimmer keyframes + a reduced-motion escape hatch.
          Scoped via a unique class prefix so this can't collide with other
          routes' styles if multiple loading.tsx files exist in the tree. */}
      <style>{`
        @keyframes loans-skel-shimmer {
          0%   { background-position: -400px 0; }
          100% { background-position: 400px 0; }
        }
        .loans-skel {
          background-image: linear-gradient(
            90deg,
            var(--skel-base, rgba(15,23,42,0.06)) 25%,
            var(--skel-shine, rgba(15,23,42,0.12)) 37%,
            var(--skel-base, rgba(15,23,42,0.06)) 63%
          );
          background-size: 800px 100%;
          animation: loans-skel-shimmer 1.6s ease-in-out infinite;
        }
        .dark .loans-skel {
          --skel-base: rgba(255,255,255,0.05);
          --skel-shine: rgba(255,255,255,0.11);
        }
        .loans-skel-deep {
          background-image: linear-gradient(
            90deg,
            rgba(255,255,255,0.06) 25%,
            rgba(255,255,255,0.14) 37%,
            rgba(255,255,255,0.06) 63%
          );
          background-size: 800px 100%;
          animation: loans-skel-shimmer 1.6s ease-in-out infinite;
        }
        /* Respect reduced-motion: fall back to a static, still-legible tint
           instead of leaving a perpetually-moving gradient on screen. */
        @media (prefers-reduced-motion: reduce) {
          .loans-skel, .loans-skel-deep {
            animation: none;
            background-image: none;
            background-color: var(--skel-base, rgba(15,23,42,0.08));
          }
          .dark .loans-skel, .dark .loans-skel-deep {
            background-color: rgba(255,255,255,0.07);
          }
        }
      `}</style>

      {/* ── Header ── */}
      <div className="mb-6 sm:mb-8 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center gap-2">
            <div className="loans-skel h-3 w-16 rounded-full" />
            <div className="loans-skel h-4 w-14 rounded-full" />
          </div>
          <div className="loans-skel h-9 w-44 rounded-lg" />
        </div>
        <div className="loans-skel h-[52px] sm:h-12 w-full sm:w-40 rounded-full" />
      </div>

      {/* ── Summary strip — 3 cards, matches grid-cols-2 sm:grid-cols-3 ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4 mb-8 sm:mb-10">
        <div className="col-span-2 sm:col-span-1 rounded-3xl p-5 sm:p-6 border border-slate-200/70 dark:border-white/[0.06] bg-white dark:bg-white/[0.02]">
          <div className="loans-skel h-2.5 w-20 rounded mb-3" />
          <div className="loans-skel h-8 w-28 rounded mb-2" />
          <div className="loans-skel h-2.5 w-24 rounded" />
        </div>
        {[0, 1].map(i => (
          <div key={i} className="rounded-3xl p-5 sm:p-6 border border-slate-200/70 dark:border-white/[0.06] bg-white dark:bg-white/[0.02]">
            <div className="loans-skel h-2.5 w-16 rounded mb-3" />
            <div className="loans-skel h-8 w-20 rounded mb-2" />
            <div className="loans-skel h-2.5 w-16 rounded" />
          </div>
        ))}
      </div>

      {/* ── Current bill hero — same rounded-[28px] dark card shape as the real one,
          so the shimmer-to-content transition doesn't resize or reflow ── */}
      <div className="mb-10 sm:mb-12">
        <div className="flex items-center gap-3 mb-4">
          <div className="loans-skel h-2 w-2 rounded-full" />
          <div className="loans-skel h-2.5 w-24 rounded" />
        </div>

        <div className="rounded-[28px] overflow-hidden shadow-xl bg-gradient-to-br from-[#0d3d36] via-[#0a2e28] to-[#04120f] p-6 sm:p-8">
          <div className="flex items-center justify-between mb-6">
            <div className="loans-skel-deep h-7 w-24 rounded-full" />
            <div className="loans-skel-deep h-4 w-16 rounded" />
          </div>
          <div className="loans-skel-deep h-3.5 w-40 rounded mb-2" />
          <div className="loans-skel-deep h-11 w-56 rounded mb-2" />
          <div className="loans-skel-deep h-3.5 w-48 rounded mb-6" />
          <div className="flex flex-wrap gap-2 mb-6">
            {[0, 1, 2].map(i => (
              <div key={i} className="loans-skel-deep h-7 w-24 rounded-xl" />
            ))}
          </div>
          <div className="loans-skel-deep h-[52px] w-full rounded-2xl" />
        </div>

        {/* Upcoming bill rows */}
        <div className="mt-4 flex flex-col gap-2.5">
          <div className="loans-skel h-2.5 w-24 rounded ml-1" />
          {[0, 1].map(i => (
            <div key={i} className="flex items-center justify-between px-5 py-4 rounded-2xl border border-slate-200 dark:border-white/[0.06] bg-white dark:bg-white/[0.02]">
              <div className="flex items-center gap-3.5">
                <div className="loans-skel w-10 h-10 rounded-2xl shrink-0" />
                <div className="flex flex-col gap-1.5">
                  <div className="loans-skel h-3.5 w-28 rounded" />
                  <div className="loans-skel h-2.5 w-20 rounded" />
                </div>
              </div>
              <div className="loans-skel h-4 w-16 rounded" />
            </div>
          ))}
        </div>
      </div>

      {/* ── Loan history table ── */}
      <div className="rounded-3xl bg-white dark:bg-white/[0.02] border border-slate-200 dark:border-white/[0.05] shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-5 sm:px-7 py-4 sm:py-5 border-b border-slate-100 dark:border-white/[0.06]">
          <div className="flex flex-col gap-1.5">
            <div className="loans-skel h-4 w-24 rounded" />
            <div className="loans-skel h-2.5 w-40 rounded" />
          </div>
          <div className="hidden sm:block loans-skel h-2.5 w-32 rounded" />
        </div>

        <div className="hidden sm:grid grid-cols-[1fr_auto_auto_auto_auto] gap-4 px-7 py-3 border-b border-slate-100 dark:border-white/[0.04]">
          {[0, 1, 2, 3, 4].map(i => (
            <div key={i} className="loans-skel h-2.5 w-12 rounded ml-auto first:ml-0" />
          ))}
        </div>

        <div className="divide-y divide-slate-100 dark:divide-white/[0.04]">
          {[0, 1, 2].map(row => (
            <div key={row} className="grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_auto_auto_auto_auto] gap-3 sm:gap-4 items-center px-5 sm:px-7 py-4 sm:py-5">
              <div className="flex flex-col gap-2 min-w-0">
                <div className="loans-skel h-3.5 w-32 rounded" />
                <div className="loans-skel h-2.5 w-40 rounded" />
              </div>
              <div className="hidden sm:block loans-skel h-3 w-10 rounded ml-auto" />
              <div className="hidden sm:block loans-skel h-3 w-14 rounded ml-auto" />
              <div className="hidden sm:block loans-skel h-3 w-16 rounded ml-auto" />
              <div className="loans-skel h-5 w-16 rounded-full ml-auto" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}