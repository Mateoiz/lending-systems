// src/components/SidebarRail.tsx
'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const RAIL_ITEMS = [
  { href: '/home',     label: 'Dashboard',   icon: <path strokeLinecap="round" strokeLinejoin="round" d="M3 10l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V10z" /> },
  { href: '/wallet',   label: 'Wallet',      icon: <><rect x="2" y="6" width="20" height="14" rx="2" strokeLinecap="round" strokeLinejoin="round"/><path strokeLinecap="round" strokeLinejoin="round" d="M16 12h.01M2 10h20" /></> },
  { href: '/loans',    label: 'My Loans',    icon: <><line x1="12" y1="2" x2="12" y2="22" strokeLinecap="round" strokeLinejoin="round"/><path strokeLinecap="round" strokeLinejoin="round" d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></> },
  { href: '/apply',    label: 'Apply Now',   icon: <><line x1="12" y1="5" x2="12" y2="19" strokeLinecap="round" strokeLinejoin="round"/><line x1="5" y1="12" x2="19" y2="12" strokeLinecap="round" strokeLinejoin="round"/></> },
  { href: '/profile',  label: 'Profile',     icon: <><circle cx="12" cy="8" r="4" strokeLinecap="round" strokeLinejoin="round"/><path strokeLinecap="round" strokeLinejoin="round" d="M4 21c0-4 4-6 8-6s8 2 8 6" /></> },
] as const

// ... rest of your component remains unchanged

// Sidebar is w-20 (80px) folded. This nav has px-3 (12px) padding on each
// side, so the true content column is 80 - 24 = 56px. The icon slot below
// is sized to exactly 56px (w-14) so it fills that column and centers dead
// center at the sidebar's true 40px midpoint — a 48px (w-12) slot, used
// previously, centers 4px left of that, which is the visible "off-center"
// bias. Every icon-bearing element in the sidebar (nav rows, theme toggle,
// lock/sign-out, avatar) uses this same 56px slot so they all sit on one
// shared centerline.
const ICON_SLOT = 'w-14 h-12 flex items-center justify-center shrink-0'

export function SidebarRail() {
  const pathname = usePathname()

  return (
    <nav className="relative z-20 flex flex-col gap-1 px-3 pt-6 overflow-x-hidden custom-scrollbar">
      {RAIL_ITEMS.map(item => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`)
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            // FIX: this is Next.js client-side navigation — the sidebar
            // (layout.tsx) never unmounts between route changes, so a click
            // here focuses the link and nothing ever un-focuses it once the
            // new page has loaded. focus-within (which keeps the sidebar
            // unfolded for keyboard users) then stays true indefinitely,
            // even after the mouse leaves the sidebar entirely — that's
            // "hover it open, click a link, sidebar never folds back."
            // Blurring on click releases focus the instant navigation is
            // triggered; it doesn't block or delay the navigation itself.
            onClick={e => e.currentTarget.blur()}
            className={`relative flex items-center rounded-xl transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3ED9BE]/60 ${
              active
                ? 'text-[#3ED9BE] bg-[#3ED9BE]/[0.09] shadow-[inset_0_0_0_1px_rgba(62,217,190,0.4),0_0_20px_-6px_rgba(62,217,190,0.5)]'
                // FIX: inactive icons sat at white/40 with a fully-transparent
                // background, which against this dark a green reads as barely
                // visible — the screenshot showed only the active icon as
                // legible and everything else nearly disappearing. Raised
                // to white/60 at rest and full white on hover (was teal on
                // hover only, so the "you're about to click this" signal
                // was weak too).
                : 'text-white/60 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            {active && (
              <span
                aria-hidden="true"
                className="absolute -left-3 top-1/2 -translate-y-1/2 w-[3px] h-6 rounded-full bg-[#3ED9BE] shadow-[0_0_8px_rgba(62,217,190,0.7)]"
              />
            )}

            <span className={ICON_SLOT}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                {item.icon}
              </svg>
            </span>

            <span
              className="overflow-hidden whitespace-nowrap text-[13px] font-semibold tracking-wide
                         max-w-0 opacity-0 group-hover:max-w-[180px] group-hover:opacity-100
                         transition-[max-width,opacity] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:delay-100"
            >
              {item.label}
            </span>
          </Link>
        )
      })}
    </nav>
  )
}