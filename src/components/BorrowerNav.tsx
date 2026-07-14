// src/components/BorrowerNav.tsx
'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

type NavItem = {
  href: string
  label: string
  mobileLabel?: string   // shorter label for the bottom bar, falls back to `label`
  icon: React.ReactNode
}

const NAV_ITEMS: NavItem[] = [
  {
    href: '/home',
    label: 'Home',
    icon: (
      <>
        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <polyline points="9 22 9 12 15 12 15 22" />
      </>
    ),
  },
  {
    href: '/wallet',
    label: 'Wallet',
    icon: (
      <>
        <path d="M21 12V7H5a2 2 0 0 1 0-4h14v4" />
        <path d="M3 5v14a2 2 0 0 0 2 2h16v-5" />
        <path d="M18 12a2 2 0 0 0 0 4h4v-4Z" />
      </>
    ),
  },
  {
    href: '/loans',
    label: 'My Loans',
    mobileLabel: 'Loans',
    icon: (
      <>
        <line x1="12" y1="1" x2="12" y2="23" />
        <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
      </>
    ),
  },
  {
    href: '/apply',
    label: 'Apply for a Loan',
    mobileLabel: 'Apply',
    icon: (
      <>
        <circle cx="12" cy="12" r="10" />
        <line x1="12" y1="8" x2="12" y2="16" />
        <line x1="8" y1="12" x2="16" y2="12" />
      </>
    ),
  },
]

const PROFILE_ITEM: NavItem = {
  href: '/profile',
  label: 'Profile',
  icon: (
    <>
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </>
  ),
}

// Single source of truth for "is this route active" — used by both mobile
// and desktop renderers so they can never disagree on which item is highlighted.
function isActive(pathname: string, href: string) {
  if (href === '/home') return pathname === '/home'
  return pathname === href || pathname.startsWith(href + '/')
}

export function BorrowerNav({ mobile = false }: { mobile?: boolean }) {
  const pathname = usePathname()

  if (mobile) {
    const mobileItems = [...NAV_ITEMS, PROFILE_ITEM]
    return (
      <>
        {mobileItems.map(item => (
          <MobileNavLink key={item.href} item={item} active={isActive(pathname, item.href)} />
        ))}
      </>
    )
  }

  return (
    <nav className="flex flex-col gap-1.5">
      {NAV_ITEMS.map(item => (
        <DesktopNavLink key={item.href} item={item} active={isActive(pathname, item.href)} />
      ))}

      <div className="mt-6">
        <p className="text-[11px] font-semibold uppercase tracking-widest px-2 mb-2 text-slate-400 dark:text-neutral-500">
          Account
        </p>
        <DesktopNavLink item={PROFILE_ITEM} active={isActive(pathname, PROFILE_ITEM.href)} />
      </div>
    </nav>
  )
}

// ── Desktop sidebar link — single implementation, was previously duplicated
// between the main NAV_ITEMS.map and the standalone ProfileNavItem component ──
function DesktopNavLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      className={`group relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-300 ${
        active
          ? 'bg-emerald-50 text-emerald-700 border border-emerald-100 shadow-sm dark:bg-emerald-500/10 dark:text-emerald-400 dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.05)] dark:border-emerald-500/20'
          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-transparent dark:text-neutral-400 dark:hover:bg-white/[0.04] dark:hover:text-neutral-200'
      }`}
    >
      {active && (
        <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-emerald-600 dark:bg-emerald-500 rounded-r-full shadow-[0_0_10px_rgba(20,107,92,0.3)] dark:shadow-[0_0_10px_rgba(62,217,190,0.6)]" />
      )}
      <div className={`flex-shrink-0 ${active ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-400 group-hover:text-slate-600 dark:text-neutral-500 dark:group-hover:text-neutral-300'} transition-colors duration-300`}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          {item.icon}
        </svg>
      </div>
      <span className="truncate">{item.label}</span>
    </Link>
  )
}

// ── Mobile bottom-bar link ──────────────────────────────────────────────────
function MobileNavLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      className="flex flex-col items-center gap-1 px-2.5 py-1 min-w-0"
    >
      <div className={`${active ? 'text-emerald-700 dark:text-[#3ED9BE]' : 'text-slate-400 dark:text-neutral-500'} transition-colors duration-300`}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          {item.icon}
        </svg>
      </div>
      <span className={`text-[10px] font-semibold tracking-wide truncate max-w-[56px] ${active ? 'text-emerald-700 dark:text-[#3ED9BE]' : 'text-slate-400 dark:text-neutral-500'}`}>
        {item.mobileLabel ?? item.label}
      </span>
    </Link>
  )
}