// src/app/(borrower)/layout.tsx
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { logout, lockSession } from '@/app/actions/auth'
import { ThemeToggle } from '@/components/ThemeToggle'
import { BorrowerNav } from '@/components/BorrowerNav'
import { SidebarRail } from '@/components/SidebarRail'
import { BlurOnClick } from '@/components/BlurOnClick'
import { ReleaseFocusOnHide } from '@/components/ReleaseFocusOnHide'
import { Fraunces, JetBrains_Mono } from 'next/font/google'

const fraunces = Fraunces({ subsets: ['latin'], weight: ['400', '500', '600', '700', '900'], style: ['normal', 'italic'], variable: '--font-display' })
const mono = JetBrains_Mono({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-mono' })

const GRAIN_URI =
  "data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20width='200'%20height='200'%3E%3Cfilter%20id='n'%3E%3CfeTurbulence%20type='fractalNoise'%20baseFrequency='0.85'%20numOctaves='4'%20stitchTiles='stitch'/%3E%3C/filter%3E%3Crect%20width='100%25'%20height='100%25'%20filter='url(%23n)'/%3E%3C/svg%3E"

// Shared with SidebarRail.tsx's ICON_SLOT — 56px, matching the sidebar's
// true centered content column (80px folded width - 12px padding each
// side). Every icon in the sidebar (nav, theme toggle, lock, sign-out,
// avatar) uses this exact slot so nothing sits off the shared centerline.
const ICON_SLOT = 'w-14 h-11 flex items-center justify-center shrink-0'

export default async function HomeLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const { data: borrower } = await supabase
    .from('borrowers')
    .select('first_name, last_name, credit_limit')
    .eq('profile_id', user.id)
    .single()

  const fullName = borrower ? `${borrower.first_name} ${borrower.last_name}` : user.user_metadata?.full_name || user.email?.split('@')[0] || 'Client'
  const initials = fullName.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2)
  const isHighTier = (borrower?.credit_limit ?? 0) >= 30000

  return (
    <div className={`${fraunces.variable} ${mono.variable} min-h-screen flex bg-[#F4F0E6] dark:bg-[#030604] text-slate-900 dark:text-neutral-200 selection:bg-[#3ED9BE]/30 font-sans transition-colors duration-500`}>

      {/* Renders nothing — see component for why this is needed alongside
          BlurOnClick. That one handles clicks; this one handles leaving the
          tab entirely, which is a separate way focus-within got stuck open. */}
      <ReleaseFocusOnHide />

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#0c2e26] focus:text-white focus:text-[13px] focus:font-semibold focus:shadow-lg"
      >
        Skip to content
      </a>

      {/* ── GLOBAL AMBIENT BACKGROUND ── */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-[#3ED9BE] opacity-[0.02] dark:opacity-[0.03] blur-[120px] rounded-full" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-[#E3AE2E] opacity-[0.015] dark:opacity-[0.02] blur-[150px] rounded-full" />
        <div className="absolute inset-0 opacity-[0.02] dark:opacity-[0.03]" style={{ backgroundImage: 'repeating-linear-gradient(to bottom, transparent, transparent 39px, currentColor 39px, currentColor 40px)' }} />
      </div>

      {/* ── DESKTOP LEDGER SPINE (SIDEBAR) ── */}
      <aside
        className="peer group hidden sm:flex fixed top-0 left-0 h-full w-20 hover:w-[320px] focus-within:w-[320px] flex-col z-40 overflow-hidden
                   bg-gradient-to-br from-[#0c2e26] via-[#051c17] to-[#020a08]
                   border-r border-[#3ED9BE]/10 shadow-[8px_0_40px_rgba(0,0,0,0.4)]
                   transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
      >
        <div className="absolute left-0 top-0 h-full w-[4px] bg-gradient-to-b from-[#FFF2B2] via-[#D4AF37] to-[#8C6B14] shadow-[2px_0_10px_rgba(212,175,55,0.4)] z-50" />
        <div aria-hidden="true" className="absolute inset-0 opacity-[0.06] pointer-events-none mix-blend-overlay z-10" style={{ backgroundImage: `url("${GRAIN_URI}")` }} />
        <div className="absolute inset-0 opacity-0 group-hover:opacity-[0.03] transition-opacity duration-500 pointer-events-none z-10" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,1) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,1) 1px,transparent 1px)', backgroundSize: '24px 24px' }} />
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-96 opacity-[0.12] pointer-events-none z-10" style={{ background: 'radial-gradient(120% 100% at 30% 0%, #D4AF37, transparent 70%)' }} />
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-64 opacity-[0.15] pointer-events-none z-10" style={{ background: 'radial-gradient(100% 100% at 20% 100%, #3ED9BE, transparent 70%)' }} />

        {/* ── Branding Header ──
            Logo icon sits in the same 56px slot too (px-5 = 20px left pad +
            w-10(40px) icon + ... previously used pl-5 which put the icon
            8px further left than the nav rows below it — swapped to the
            shared px-3 + ICON_SLOT so the logo mark lines up on the exact
            same vertical centerline as every nav icon underneath it). */}
        <div className="relative z-20 flex items-center px-3 py-8 border-b border-white/[0.08] shrink-0">
          <span className={ICON_SLOT}>
            <span className="relative flex items-center justify-center w-10 h-10 rounded-xl border border-[#3ED9BE]/40 bg-white/[0.03] shadow-[0_0_15px_rgba(62,217,190,0.15)] group-hover:scale-105 transition-transform duration-500">
              <span className="absolute inset-0 rounded-xl bg-[#3ED9BE]/20 blur-md pointer-events-none" />
              <svg className="relative z-10 text-[#3ED9BE]" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
              </svg>
            </span>
          </span>
          <div className="opacity-0 translate-x-2 group-hover:translate-x-0 group-hover:opacity-100 transition-all duration-500 ease-out whitespace-nowrap overflow-hidden">
            <p className="text-[22px] leading-none text-white italic tracking-tight" style={{ fontFamily: 'var(--font-display)' }}>
              Lend It Be
            </p>
            <p className="text-[9px] font-bold text-[#3ED9BE] uppercase tracking-[0.3em] mt-1.5 font-mono">
              Private Capital
            </p>
          </div>
        </div>

        {/* ── Nav ── */}
        <SidebarRail />

        {/* Decorative filler for the empty stretch SidebarRail's flex-1
            leaves above the footer — previously just blank green, which
            read as unfinished rather than intentional. A thin center rule
            with faint tick marks nods at the ledger/ruler motif used
            elsewhere (the ledger-line background on the main content, the
            gold spine edge) instead of introducing a new decorative idea. */}
        <div aria-hidden="true" className="relative z-20 flex-1 min-h-[24px] flex justify-center py-2">
          <div className="w-px bg-gradient-to-b from-transparent via-white/[0.08] to-transparent" />
        </div>

        {/* ── Theme toggle — same slot width as everything else ──
            Wrapped in BlurOnClick: this button lives inside the aside that
            uses focus-within to stay unfolded for keyboard users. Clicking
            it (not just tabbing to it) focused it permanently with nothing
            to release that focus afterward, so the sidebar never re-folded
            once you'd clicked the toggle even after moving the mouse away. */}
        <div className="relative z-20 px-3 pb-1 shrink-0">
          <BlurOnClick>
            <div className="flex items-center">
              <span className={ICON_SLOT}>
                <ThemeToggle />
              </span>
              <span className="overflow-hidden whitespace-nowrap text-[11px] font-semibold text-white/40 max-w-0 opacity-0 group-hover:max-w-[140px] group-hover:opacity-100 transition-[max-width,opacity] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:delay-100">
                Toggle theme
              </span>
            </div>
          </BlurOnClick>
        </div>

        {/* ── Footer ──
            FIX: Lock and Sign-out used to sit side by side (w-14 + w-11 =
            100px) inside a 56px column — they didn't fit, so the pair
            rendered off-axis and the second button crowded the edge. They're
            now two stacked rows using the exact same nav-row pattern
            (ICON_SLOT + expanding label), so they sit on the same
            centerline as the nav icons above and the avatar below instead
            of competing for horizontal space that doesn't exist when
            folded. */}
        <div className="relative z-20 border-t border-white/[0.08] px-3 py-2 shrink-0 flex flex-col gap-1">
          <form action={lockSession}>
            <button
              type="submit"
              className="w-full flex items-center rounded-xl text-white/60 hover:text-[#3ED9BE] hover:bg-white/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3ED9BE]/60"
            >
              <span className={ICON_SLOT}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                </svg>
              </span>
              <span className="overflow-hidden whitespace-nowrap text-[12px] font-bold max-w-0 opacity-0 group-hover:max-w-[140px] group-hover:opacity-100 transition-[max-width,opacity] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:delay-100">
                Secure session
              </span>
            </button>
          </form>

          <form action={logout}>
            <button
              type="submit"
              className="w-full flex items-center rounded-xl text-white/60 hover:text-[#F43F5E] hover:bg-white/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F43F5E]/60"
            >
              <span className={ICON_SLOT}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
                  <polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
                </svg>
              </span>
              <span className="overflow-hidden whitespace-nowrap text-[12px] font-bold max-w-0 opacity-0 group-hover:max-w-[140px] group-hover:opacity-100 transition-[max-width,opacity] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:delay-100">
                Sign out
              </span>
            </button>
          </form>

          {/* Identity row — avatar in the shared slot, name/email/tier
              revealing beside it, same pattern as everything above. */}
          <div className="flex items-center mt-1 pt-2 border-t border-dashed border-white/[0.1]">
            <span className={ICON_SLOT}>
              <span className={`w-9 h-9 rounded-full flex items-center justify-center text-[11px] font-black border-2 font-mono ${isHighTier ? 'border-[#D4AF37] text-[#D4AF37] bg-[#D4AF37]/10 shadow-[0_0_14px_-4px_rgba(212,175,55,0.7)]' : 'border-[#3ED9BE]/60 text-[#3ED9BE] bg-[#3ED9BE]/10 shadow-[0_0_14px_-4px_rgba(62,217,190,0.6)]'}`}>
                {initials}
              </span>
            </span>
            <div className="overflow-hidden whitespace-nowrap max-w-0 opacity-0 group-hover:max-w-[220px] group-hover:opacity-100 transition-[max-width,opacity] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:delay-100 flex items-center gap-2">
              <div>
                <p className="text-[13px] font-bold text-white leading-tight">{fullName}</p>
                <p className="text-[10px] text-[#3ED9BE]/70 mt-0.5 font-mono tracking-wider">{user.email}</p>
              </div>
              <span
                className={`shrink-0 text-[9px] font-black uppercase tracking-wider px-2 py-1 rounded-full ${
                  isHighTier ? 'bg-[#D4AF37]/15 text-[#D4AF37]' : 'bg-[#3ED9BE]/15 text-[#3ED9BE]'
                }`}
              >
                {isHighTier ? 'Gold' : 'Standard'}
              </span>
            </div>
          </div>
        </div>
      </aside>

      {/* ── MOBILE BOTTOM NAV ── */}
      <nav className="sm:hidden fixed bottom-4 left-4 right-4 z-50 flex items-center justify-between gap-2 bg-[#051c17]/80 backdrop-blur-xl border border-white/10 rounded-[24px] shadow-[0_15px_35px_rgba(0,0,0,0.4)] py-2.5 px-3">
        <BorrowerNav mobile />
        <div className="px-2 border-l border-white/10 h-8 flex items-center">
          <ThemeToggle />
        </div>
      </nav>

      {/* ── MAIN CONTENT WRAPPER ── */}
      <main
        id="main-content"
        className="relative z-10 flex-1 flex flex-col sm:ml-20 peer-hover:sm:ml-[320px] peer-focus-within:sm:ml-[320px] min-h-screen p-4 pb-32 sm:p-8 sm:pb-8 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
      >
        {children}
      </main>
    </div>
  )
}