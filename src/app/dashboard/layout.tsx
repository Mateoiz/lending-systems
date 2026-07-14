// src/app/dashboard/layout.tsx
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { logout } from '@/app/actions/auth'
import Link from 'next/link'
import { ThemeToggle } from '@/components/ThemeToggle'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const fullName = user.user_metadata?.full_name || user.email?.split('@')[0] || 'User'
  const initials = fullName.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2)

  return (
    // Base themes: Light (slate-50) & Dark (#030303)
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#030303] text-slate-900 dark:text-neutral-200 selection:bg-blue-500/30 font-sans transition-colors duration-300">
      
      {/* Background ambient glow effect */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-[20%] -left-[10%] w-[50%] h-[50%] bg-blue-400/10 dark:bg-blue-900/10 rounded-full blur-[120px]" />
      </div>

      {/* Sidebar with Glassmorphism */}
      <aside className="fixed top-0 left-0 h-full w-64 flex flex-col z-30 bg-white/70 dark:bg-white/[0.02] backdrop-blur-xl border-r border-slate-200/60 dark:border-white/[0.05] shadow-lg dark:shadow-2xl transition-all duration-300">
        
        {/* Logo Section */}
        <div className="flex items-center justify-between px-6 py-7 border-b border-slate-200/60 dark:border-white/[0.05] transition-colors duration-300">
          <div className="flex items-center gap-3">
            <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-500/10 border border-blue-100 dark:border-blue-500/20 shadow-[0_0_15px_rgba(59,130,246,0.05)] dark:shadow-[0_0_15px_rgba(59,130,246,0.15)] flex-shrink-0 transition-colors duration-300">
              <div className="absolute inset-0 bg-blue-500/10 dark:bg-blue-500/20 blur-xl rounded-xl" />
              <svg className="relative z-10" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="3" width="20" height="18" rx="3" />
                <line x1="8" y1="9" x2="16" y2="9" />
                <line x1="8" y1="13" x2="16" y2="13" />
                <line x1="8" y1="17" x2="12" y2="17" />
              </svg>
            </div>
            <div>
              <p className="text-[15px] font-bold text-slate-800 dark:text-white tracking-wide leading-none">Lend IT Be</p>
              <p className="text-[10px] font-semibold text-slate-400 dark:text-neutral-500 uppercase tracking-widest mt-1">Asset Management</p>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-4 py-6 flex flex-col gap-1.5 overflow-y-auto custom-scrollbar">
          <div className="flex items-center justify-between px-2 mb-2">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-400 dark:text-neutral-500">
              Main Menu
            </p>
            <ThemeToggle />
          </div>

          <NavItem href="/dashboard" icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/>
              <rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>
            </svg>
          } label="Overview" active />

          <NavItem href="/dashboard/borrowers" icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
              <circle cx="9" cy="7" r="4"/>
              <path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
            </svg>
          } label="Borrowers" />

          <NavItem href="/dashboard/loans" icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
            </svg>
          } label="Loans" />

          <NavItem href="/dashboard/payments" icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="1" y="4" width="22" height="16" rx="3"/><line x1="1" y1="10" x2="23" y2="10"/>
            </svg>
          } label="Payments" />

          <div className="mt-6">
            <p className="text-[11px] font-semibold uppercase tracking-widest px-2 mb-2 text-slate-400 dark:text-neutral-500">
              Insights
            </p>
            <NavItem href="/dashboard/reports" icon={
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/>
                <line x1="6" y1="20" x2="6" y2="14"/>
              </svg>
            } label="Analytics" />
          </div>
        </nav>

        {/* User Profile & Logout */}
{/* User Profile & Logout */}
        <div className="p-4 border-t border-slate-200/60 dark:border-white/[0.05] bg-slate-50 dark:bg-transparent transition-colors duration-300">
          <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-white dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.05] shadow-sm dark:shadow-none mb-3 transition-colors duration-300">
            <div className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 bg-blue-50 text-blue-600 border border-blue-100 dark:bg-blue-500/10 dark:text-blue-400 dark:border-blue-500/20 transition-colors duration-300">
              {initials}
            </div>
            <div className="overflow-hidden">
              <p className="text-sm font-medium text-slate-800 dark:text-neutral-200 truncate leading-tight">{fullName}</p>
              <p className="text-[11px] text-slate-500 dark:text-neutral-500 truncate mt-0.5">{user.email}</p>
            </div>
          </div>

          <form action={logout}>
            <button
              type="submit"
              className="group w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-300 text-slate-600 hover:text-red-600 hover:bg-red-50 dark:text-neutral-400 dark:hover:text-red-400 dark:hover:bg-red-500/10 border border-transparent dark:hover:border-red-500/20"
            >
              <svg className="transition-transform group-hover:-translate-x-0.5" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
                <polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
              </svg>
              Sign out
            </button>
          </form>
        </div>
      </aside>

      {/* Main content wrapper */}
      <main className="relative flex-1 ml-64 min-h-screen z-10 p-8">
        {children}
      </main>
    </div>
  )
}

function NavItem({
  href,
  icon,
  label,
  active,
}: {
  href: string
  icon: React.ReactNode
  label: string
  active?: boolean
}) {
  return (
    <Link
      href={href}
      className={`group relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-300 ${
        active
          ? 'bg-blue-50 text-blue-600 border border-blue-100 shadow-sm dark:bg-blue-500/10 dark:text-blue-400 dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.05)] dark:border-blue-500/20'
          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-transparent dark:text-neutral-400 dark:hover:bg-white/[0.04] dark:hover:text-neutral-200'
      }`}
    >
      {/* Active Indicator Line */}
      {active && (
        <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-blue-600 dark:bg-blue-500 rounded-r-full shadow-[0_0_10px_rgba(37,99,235,0.3)] dark:shadow-[0_0_10px_rgba(59,130,246,0.6)]" />
      )}
      
      {/* Icon Wrapper */}
      <div className={`${active ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400 group-hover:text-slate-600 dark:text-neutral-500 dark:group-hover:text-neutral-300'} transition-colors duration-300`}>
        {icon}
      </div>
      
      {label}
    </Link>
  )
}