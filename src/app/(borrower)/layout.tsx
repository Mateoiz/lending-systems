  import { createClient } from '@/lib/supabase/server'
  import { redirect } from 'next/navigation'
import { logout, lockSession } from '@/app/actions/auth'
  import Link from 'next/link'
  import { ThemeToggle } from '@/components/ThemeToggle'
  import { BorrowerNav } from '@/components/BorrowerNav'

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
      .select('first_name, last_name')
      .eq('profile_id', user.id)
      .single()

    const fullName = borrower
      ? `${borrower.first_name} ${borrower.last_name}`
      : user.user_metadata?.full_name || user.email?.split('@')[0] || 'User'
    const initials = fullName.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2)

    return (
      // Base themes: Light (slate-50) & Dark (#030303)
      <div className="min-h-screen flex bg-slate-50 dark:bg-[#030303] text-slate-900 dark:text-neutral-200 selection:bg-blue-500/30 font-sans transition-colors duration-300">

        {/* Background ambient glow effect */}
        <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
          <div className="absolute -top-[20%] -left-[10%] w-[50%] h-[50%] bg-emerald-400/10 dark:bg-emerald-900/10 rounded-full blur-[120px]" />
        </div>

        {/* --- SIDEBAR (Desktop Only) --- */}
        <aside className="hidden sm:flex fixed top-0 left-0 h-full w-64 flex-col z-30 bg-white/70 dark:bg-white/[0.02] backdrop-blur-xl border-r border-slate-200/60 dark:border-white/[0.05] shadow-lg dark:shadow-2xl transition-all duration-300">

          {/* Logo Section */}
          <div className="flex items-center justify-between px-6 py-7 border-b border-slate-200/60 dark:border-white/[0.05] transition-colors duration-300">
            <div className="flex items-center gap-3">
              <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-100 dark:border-emerald-500/20 shadow-[0_0_15px_rgba(20,107,92,0.05)] dark:shadow-[0_0_15px_rgba(62,217,190,0.15)] flex-shrink-0 transition-colors duration-300">
                <div className="absolute inset-0 bg-emerald-500/10 dark:bg-emerald-500/20 blur-xl rounded-xl" />
                <svg className="relative z-10" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#146B5C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="3" width="20" height="18" rx="3" />
                  <line x1="8" y1="9" x2="16" y2="9" />
                  <line x1="8" y1="13" x2="16" y2="13" />
                  <line x1="8" y1="17" x2="12" y2="17" />
                </svg>
              </div>
              <div>
                <p className="text-[15px] font-bold text-slate-800 dark:text-white tracking-wide leading-none">Lend IT Be</p>
                <p className="text-[10px] font-semibold text-slate-400 dark:text-neutral-500 uppercase tracking-widest mt-1">My Account</p>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 px-4 py-6 overflow-y-auto custom-scrollbar">
            <div className="flex items-center justify-between px-2 mb-4">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-400 dark:text-neutral-500">
                Menu
              </p>
              <ThemeToggle />
            </div>
            <BorrowerNav />
          </nav>

          {/* User Profile & Logout */}
          <div className="p-4 border-t border-slate-200/60 dark:border-white/[0.05] bg-slate-50 dark:bg-transparent transition-colors duration-300">
            <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-white dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.05] shadow-sm dark:shadow-none mb-3 transition-colors duration-300">
              <div className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 bg-emerald-50 text-emerald-700 border border-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20 transition-colors duration-300">
                {initials}
              </div>
              <div className="overflow-hidden">
                <p className="text-sm font-medium text-slate-800 dark:text-neutral-200 truncate leading-tight">{fullName}</p>
                <p className="text-[11px] text-slate-500 dark:text-neutral-500 truncate mt-0.5">{user.email}</p>
              </div>
            </div>

<form action={lockSession} className="mb-1.5">
            <button
              type="submit"
              className="group w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-300 text-slate-600 hover:text-blue-600 hover:bg-blue-50 dark:text-neutral-400 dark:hover:text-blue-400 dark:hover:bg-blue-500/10 border border-transparent dark:hover:border-blue-500/20"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>
              </svg>
              Lock
            </button>
          </form>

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

        {/* --- MOBILE BOTTOM NAV (Mobile Only) --- */}
        <nav className="sm:hidden fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around bg-white/90 dark:bg-[#0a0a0a]/90 backdrop-blur-xl border-t border-slate-200 dark:border-white/10 py-2 px-2">
          <BorrowerNav mobile />
          <div className="px-3">
            <ThemeToggle />
          </div>
        </nav>

        {/* Main content wrapper 
            Note the changes here: 
            - sm:ml-64 (only apply left margin on desktop)
            - pb-24 (add bottom padding on mobile so content isn't hidden under the nav) 
            - sm:pb-8 (reset bottom padding on desktop) 
        */}
        <main className="relative flex-1 sm:ml-64 min-h-screen z-10 p-4 pb-24 sm:p-8 sm:pb-8">
          {children}
        </main>
      </div>
    )
  }