// src/app/home/page.tsx
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Fraunces, JetBrains_Mono } from 'next/font/google'
import WalletHero from './WalletHero'

const fraunces = Fraunces({ subsets: ['latin'], weight: ['500', '600'], variable: '--font-display' })
const mono = JetBrains_Mono({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-mono' })

const TIERS = [
  { name: 'Starter',  min: 0,     max: 10000,  gradient: 'linear-gradient(135deg, #1c1f2e 0%, #2b2f45 45%, #1a1d2b 100%)', foil: '#8FA9F5', accent: '#8FA9F5', textOnCard: '#f4f5fb' },
  { name: 'Silver',   min: 10000, max: 30000,  gradient: 'linear-gradient(135deg, #3a3f4b 0%, #6b7280 45%, #33363f 100%)', foil: '#E4E7EC', accent: '#E4E7EC', textOnCard: '#ffffff' },
  { name: 'Gold',     min: 30000, max: 60000,  gradient: 'linear-gradient(135deg, #2e2410 0%, #6b4f14 45%, #241b0a 100%)', foil: '#E0BE5A', accent: '#F3D27A', textOnCard: '#fff8e6' },
  { name: 'Platinum', min: 60000, max: 100000, gradient: 'linear-gradient(135deg, #061f1c 0%, #0d3d36 45%, #04120f 100%)', foil: '#3ED9BE', accent: '#3ED9BE', textOnCard: '#eafffb' },
] as const

function getTier(limit: number) {
  const idx = TIERS.findIndex(t => limit >= t.min && limit < t.max)
  const tier = idx === -1 ? TIERS[TIERS.length - 1] : TIERS[idx]
  const next = TIERS[TIERS.indexOf(tier) + 1]
  const progressInTier = next ? Math.min(100, Math.round(((limit - tier.min) / (next.min - tier.min)) * 100)) : 100
  return { tier, next, progressInTier }
}

function greeting() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

export default async function HomePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: borrower } = await supabase
    .from('borrowers')
    .select('id, first_name, last_name, credit_limit, kyc_verified, card_number')
    .eq('profile_id', user.id)
    .single()

  if (!borrower) redirect('/register')

  const [{ data: openLoans }, { data: allLoans }, { data: wallet }] = await Promise.all([
    supabase
      .from('loans')
      .select('id, principal_amount, monthly_amortization, status, due_date, disbursed_at')
      .eq('borrower_id', borrower.id)
      .in('status', ['active', 'overdue'])
      .order('due_date', { ascending: true }),
    supabase
      .from('loans')
      .select('id, principal_amount, status, created_at')
      .eq('borrower_id', borrower.id)
      .order('created_at', { ascending: false })
      .limit(6),
    supabase
      .from('borrower_wallets')
      .select('balance')
      .eq('borrower_id', borrower.id)
      .single(),
  ])

  const creditLimit = borrower.credit_limit ?? 0
  const outstanding = openLoans?.reduce((sum, l) => sum + (l.principal_amount || 0), 0) ?? 0
  const available = Math.max(0, creditLimit - outstanding)
  const utilizationPct = creditLimit > 0 ? Math.min(100, Math.round((outstanding / creditLimit) * 100)) : 0
  const walletBalance = wallet?.balance ?? 0

  const upcoming = openLoans?.filter(l => l.due_date) ?? []
  const nextDue = upcoming[0]
  const daysUntilDue = nextDue?.due_date
    ? Math.ceil((new Date(nextDue.due_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : null
  const isUrgent = daysUntilDue !== null && daysUntilDue <= 3

  const paidLoansCount = allLoans?.filter(l => l.status === 'paid').length ?? 0
  const hasActiveLoan = (openLoans?.length ?? 0) > 0

  const { tier } = getTier(creditLimit)

  const last4 = borrower.card_number ? borrower.card_number.slice(-4) : '----'
  const cardholderName = `${borrower.first_name} ${borrower.last_name}`.toUpperCase()

  const checklist = [
    { label: 'Take out your first loan', done: (allLoans?.length ?? 0) > 0 },
    { label: 'Repay a loan on time', done: paidLoansCount > 0 },
    { label: 'Repay 3 loans on time', done: paidLoansCount >= 3 },
  ]
  const checklistDone = checklist.filter(c => c.done).length

  const statusDot: Record<string, string> = {
    active: 'bg-[#146B5C] dark:bg-[#3ED9BE]', paid: 'bg-[#3B5FCB] dark:bg-[#8FA9F5]', pending: 'bg-[#C9A227] dark:bg-[#E0BE5A]',
    overdue: 'bg-[#A23B2E] dark:bg-[#F0897A]', rejected: 'bg-slate-400',
  }
  const statusLabel: Record<string, string> = {
    active: 'text-[#146B5C] dark:text-[#3ED9BE]', paid: 'text-[#3B5FCB] dark:text-[#8FA9F5]',
    pending: 'text-[#8A6A0F] dark:text-[#E0BE5A]', overdue: 'text-[#A23B2E] dark:text-[#F0897A]',
    rejected: 'text-slate-500',
  }

  return (
    <div className={`${fraunces.variable} ${mono.variable} max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-[max(env(safe-area-inset-bottom),6rem)]`}>

      {/* ── Urgent payment banner (mobile-first, only when it matters) ── */}
      {isUrgent && nextDue && (
        <Link
          href="/loans"
          className="flex items-center justify-between gap-3 mb-4 sm:hidden rounded-2xl px-5 py-4 bg-gradient-to-r from-[#A23B2E] to-[#822a1f] text-white shadow-lg active:scale-[0.98] transition-transform"
        >
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider opacity-90 mb-0.5">
              {daysUntilDue! <= 0 ? 'Payment due now' : `Due in ${daysUntilDue} day${daysUntilDue === 1 ? '' : 's'}`}
            </p>
            <p className="font-mono text-[18px] font-bold tabular-nums">
              ₱{(nextDue.monthly_amortization ?? 0).toLocaleString('en-PH')}
            </p>
          </div>
          <span className="flex-shrink-0 text-[12px] font-bold bg-white/20 px-3.5 py-2.5 rounded-xl backdrop-blur-sm">
            Pay now →
          </span>
        </Link>
      )}

      {/* Greeting */}
      <div className="mb-6 sm:mb-8 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 sm:gap-4">
        <div>
          <p className="text-[11px] sm:text-[12px] font-bold uppercase tracking-[0.2em] text-[#146B5C] dark:text-[#3ED9BE] mb-1.5">
            {greeting()}
          </p>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-white" style={{ fontFamily: 'var(--font-display)' }}>
            {borrower.first_name}
          </h1>
        </div>
        <p className="font-mono text-[12px] sm:text-[13px] font-medium text-slate-500 dark:text-neutral-400 tabular-nums">
          {new Date().toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric' })}
        </p>
      </div>

      {/* ── Hero row: Wallet Hero & Credit Line ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5 lg:gap-6 mb-5 sm:mb-8">
        <div className="lg:col-span-2 flex flex-col h-full">
          <WalletHero
            balance={walletBalance}
            last4={last4}
            cardholderName={cardholderName}
            tier={tier}
            hasActiveLoan={hasActiveLoan}
          />
        </div>

        {/* Credit line */}
        <div className="flex flex-col h-full">
          <div className="rounded-2xl p-5 sm:p-6 border border-slate-200/70 dark:border-white/[0.06] bg-[var(--surface)] shadow-sm flex flex-col justify-center flex-1 h-full">
            <div className="flex items-center justify-between mb-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-500 dark:text-neutral-500">
                Available
              </p>
              <span
                className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                style={{ background: `${tier.accent}22`, color: tier.name === 'Silver' ? '#6B7280' : tier.accent }}
              >
                {tier.name}
              </span>
            </div>
            <p className="font-mono text-3xl sm:text-4xl font-semibold text-slate-900 dark:text-white tabular-nums mb-4 tracking-tight" style={{ fontFamily: 'var(--font-mono)' }}>
              ₱{available.toLocaleString('en-PH')}
            </p>
            <div className="h-1.5 w-full rounded-full overflow-hidden bg-slate-100 dark:bg-white/10 mb-3">
              <div
                className="h-full rounded-full transition-all"
                style={{ width: `${utilizationPct}%`, backgroundColor: tier.name === 'Silver' ? '#9CA3AF' : tier.accent }}
              />
            </div>
            <p className="text-[12px] text-slate-500 dark:text-neutral-400 mb-6">
              ₱{outstanding.toLocaleString('en-PH')} of ₱{creditLimit.toLocaleString('en-PH')} used
            </p>
            <Link
              href="/apply"
              className="flex items-center justify-center gap-1.5 w-full min-h-[48px] py-3 rounded-xl text-[14px] font-bold text-white bg-[#146B5C] active:bg-[#0F5548] transition-colors shadow-md mt-auto"
            >
              Request a loan →
            </Link>
          </div>
        </div>
      </div>

      {/* ── Quick actions: Clean grid replacing the broken scroll hack ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mb-6 sm:mb-8">
        <QuickAction href="/wallet" label="Wallet" sub="Balance & history" icon={
          <><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4" /><path d="M3 5v14a2 2 0 0 0 2 2h16v-5" /><path d="M18 12a2 2 0 0 0 0 4h4v-4Z" /></>
        } />
        <QuickAction href="/apply" label="Apply" sub="New loan" icon={
          <><path d="M12 5v14M5 12h14" /></>
        } />
        <QuickAction href="/loans" label="Pay" sub="Settle balance" icon={
          <><rect x="2" y="6" width="20" height="12" rx="2" /><path d="M2 10h20" /></>
        } highlight={isUrgent} />
        <QuickAction href="/loans" label="History" sub="Past loans" icon={
          <><path d="M3 3v18h18" /><path d="M18.7 8.3l-5.2 5.2-3-3-3.5 3.5" /></>
        } />
      </div>

      {/* ── Info cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 lg:gap-6 mb-6 sm:mb-8">
        
        {/* Next payment */}
        <div
          className={`rounded-2xl p-5 sm:p-6 border shadow-sm flex flex-col justify-center h-full ${
            isUrgent
              ? 'border-[var(--brick-red)]/25'
              : 'border-slate-200/70 dark:border-white/[0.06] bg-[var(--surface)]'
          }`}
          style={isUrgent ? { background: 'linear-gradient(155deg, var(--brick-red-glow), transparent 60%), var(--surface)' } : undefined}
        >
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-500 dark:text-neutral-500 mb-3 sm:mb-4">Next Payment Due</p>
          {nextDue ? (
            <>
              <p className="font-mono text-3xl sm:text-4xl font-semibold text-slate-900 dark:text-white tabular-nums tracking-tight mb-1">
                ₱{(nextDue.monthly_amortization ?? 0).toLocaleString('en-PH')}
              </p>
              <p className="text-[12px] sm:text-[13px] text-slate-500 dark:text-neutral-400 mt-1">
                Due {new Date(nextDue.due_date).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}
                {daysUntilDue !== null && (
                  <span className={isUrgent ? 'text-[#A23B2E] dark:text-[#F0897A] font-semibold' : ''}>
                    {' '}· {daysUntilDue <= 0 ? 'due now' : `${daysUntilDue} day${daysUntilDue === 1 ? '' : 's'} left`}
                  </span>
                )}
              </p>
              {upcoming.length > 1 && (
                <p className="text-[11px] text-slate-400 dark:text-neutral-600 mt-3 border-t border-slate-100 dark:border-white/5 pt-3">
                  +{upcoming.length - 1} more upcoming bills
                </p>
              )}
            </>
          ) : (
            <p className="text-[13px] sm:text-[14px] font-medium text-slate-400 dark:text-neutral-500 py-2 sm:py-4">No payments due right now</p>
          )}
        </div>

        {/* Account standing */}
        <div className="rounded-2xl p-5 sm:p-6 border border-slate-200/70 dark:border-white/[0.06] bg-[var(--surface)] shadow-sm flex flex-col justify-center h-full">
          <div className="flex items-center gap-2 mb-3 sm:mb-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-500 dark:text-neutral-500">Account Standing</p>
            <span className="w-1.5 h-1.5 rounded-full bg-[#146B5C] dark:bg-[#3ED9BE] animate-pulse" />
          </div>
          <p className="font-mono text-3xl sm:text-4xl font-semibold text-[#146B5C] dark:text-[#3ED9BE] tracking-tight mb-2">Verified</p>
          <p className="text-[12px] sm:text-[13px] text-slate-500 dark:text-neutral-400">
            Pay on time to naturally raise your limit
          </p>
        </div>

        {/* Boost your limit checklist - Spans 2 cols on Tablet, 1 col on Desktop */}
        <div className="rounded-2xl p-5 sm:p-6 border border-slate-200/70 dark:border-white/[0.06] bg-[var(--surface)] shadow-sm flex flex-col justify-center sm:col-span-2 lg:col-span-1 h-full">
          <div className="flex items-center justify-between mb-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-500 dark:text-neutral-500">Boost Your Limit</p>
            <span className="text-[11px] font-mono font-semibold text-slate-400 dark:text-neutral-500 bg-slate-100 dark:bg-white/5 px-2 py-0.5 rounded-md">{checklistDone}/{checklist.length}</span>
          </div>
          <div className="flex flex-col gap-3 sm:gap-3.5">
            {checklist.map(item => (
              <div key={item.label} className="flex items-center gap-3">
                <div className={`w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 transition-colors ${
                  item.done ? 'bg-[#146B5C] dark:bg-[#3ED9BE]' : 'border border-slate-300 dark:border-white/20'
                }`}>
                  {item.done && (
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="dark:stroke-[#0a0f18]">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                </div>
                <span className={`text-[12px] sm:text-[13px] ${item.done ? 'text-slate-400 dark:text-neutral-500 line-through' : 'text-slate-700 dark:text-neutral-300 font-medium'}`}>
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent activity */}
      <div className="rounded-2xl bg-white dark:bg-white/[0.02] border border-slate-200 dark:border-white/[0.05] shadow-sm overflow-hidden">
        <div className="h-3 w-full bg-slate-50 dark:bg-[#030303] hidden sm:block" style={{
          backgroundImage: 'radial-gradient(circle at 10px 0, transparent 9px, var(--tw-receipt-bg, #fff) 9px)',
          backgroundSize: '20px 20px', backgroundRepeat: 'repeat-x',
        }} />
        <div className="flex items-center justify-between px-5 sm:px-7 py-4 sm:py-5 border-b border-dashed border-slate-200 dark:border-white/[0.08]">
          <h2 className="text-[14px] sm:text-base font-bold text-slate-900 dark:text-white tracking-wide">Recent Loans</h2>
          <Link href="/loans" className="text-[12px] sm:text-[13px] font-bold text-[#146B5C] dark:text-[#3ED9BE] active:opacity-70 flex items-center gap-1.5 min-h-[32px]">
            View all →
          </Link>
        </div>

        {allLoans && allLoans.length > 0 ? (
          <div className="divide-y divide-slate-100 dark:divide-white/[0.04]">
            {allLoans.map(loan => (
              <div key={loan.id} className="flex flex-row items-center justify-between gap-3 px-5 sm:px-7 py-4 sm:py-5 hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-colors">
                <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                  <div className={`w-2 h-2 rounded-full flex-shrink-0 hidden sm:block ${statusDot[loan.status] ?? 'bg-slate-300'}`} />
                  <div className="min-w-0">
                    <p className="text-[13px] sm:text-[14px] font-semibold text-slate-800 dark:text-neutral-200 truncate mb-0.5">Loan Request</p>
                    <div className="flex items-center gap-1.5">
                      <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 sm:hidden ${statusDot[loan.status] ?? 'bg-slate-300'}`} />
                      <p className={`text-[10px] sm:text-[11px] font-bold uppercase tracking-wider ${statusLabel[loan.status] ?? 'text-slate-400'}`}>{loan.status}</p>
                    </div>
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="font-mono text-[14px] sm:text-[15px] font-semibold text-slate-900 dark:text-white tabular-nums">
                    ₱{(loan.principal_amount ?? 0).toLocaleString('en-PH')}
                  </p>
                  <p className="font-mono text-[10px] sm:text-[11px] text-slate-400 dark:text-neutral-500 tabular-nums mt-1">
                    {new Date(loan.created_at).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-16 sm:py-20 gap-3 px-4 text-center">
            <p className="text-[14px] sm:text-[15px] font-semibold text-slate-600 dark:text-neutral-400">No loans yet</p>
            <p className="text-[12px] sm:text-[13px] text-slate-400 dark:text-neutral-600 max-w-[250px]">
              You have ₱{available.toLocaleString('en-PH')} available whenever you need it.
            </p>
            <Link href="/apply" className="mt-4 inline-flex items-center gap-2 px-6 min-h-[48px] py-3 rounded-xl text-[13px] sm:text-[14px] font-extrabold text-white bg-[#146B5C] active:bg-[#0F5548] transition-colors shadow-sm">
              Request your first loan →
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}

function QuickAction({ href, label, sub, icon, highlight }: { href: string; label: string; sub: string; icon: React.ReactNode; highlight?: boolean }) {
  return (
    <Link
      href={href}
      className={`group flex flex-col justify-between rounded-2xl p-4 sm:p-5 border shadow-sm active:scale-[0.98] sm:hover:shadow-md sm:hover:-translate-y-0.5 transition-all h-full min-h-[110px] sm:min-h-0 ${
        highlight
          ? 'border-[#146B5C]/30 bg-emerald-50/50 dark:bg-emerald-500/[0.06] dark:border-emerald-500/20'
          : 'border-slate-200/70 dark:border-white/[0.06] bg-[var(--surface)]'
      }`}
    >
      <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center mb-3 sm:mb-4 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-100 dark:border-emerald-500/20 group-active:scale-95 transition-transform">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#146B5C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="dark:stroke-[#3ED9BE]">
          {icon}
        </svg>
      </div>
      <div>
        <p className="text-[13px] sm:text-[14px] font-bold text-slate-900 dark:text-white mb-0.5">{label}</p>
        <p className="text-[11px] text-slate-500 dark:text-neutral-500 leading-tight line-clamp-1">{sub}</p>
      </div>
    </Link>
  )
}