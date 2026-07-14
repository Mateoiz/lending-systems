// src/app/(borrower)/loans/page.tsx
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Fraunces, JetBrains_Mono } from 'next/font/google'
import PayBundleModal from './PayBundleModal'

const fraunces = Fraunces({ subsets: ['latin'], weight: ['500', '600'], variable: '--font-display' })
const mono = JetBrains_Mono({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-mono' })

const TIERS = [
  { name: 'Starter',  min: 0,      max: 10000,  accent: '#8FA9F5', gradient: 'linear-gradient(135deg, #1c1f2e 0%, #2b2f45 45%, #1a1d2b 100%)', textOnCard: '#f4f5fb' },
  { name: 'Silver',   min: 10000,  max: 30000,  accent: '#E4E7EC', gradient: 'linear-gradient(135deg, #3a3f4b 0%, #6b7280 45%, #33363f 100%)', textOnCard: '#ffffff' },
  { name: 'Gold',     min: 30000,  max: 60000,  accent: '#F3D27A', gradient: 'linear-gradient(135deg, #2e2410 0%, #6b4f14 45%, #241b0a 100%)', textOnCard: '#fff8e6' },
  { name: 'Platinum', min: 60000,  max: 100000, accent: '#3ED9BE', gradient: 'linear-gradient(135deg, #061f1c 0%, #0d3d36 45%, #04120f 100%)', textOnCard: '#eafffb' },
] as const

function getTier(limit: number) {
  const idx = TIERS.findIndex(t => limit >= t.min && limit < t.max)
  return idx === -1 ? TIERS[TIERS.length - 1] : TIERS[idx]
}

type LoanPayment = {
  id: string
  amount: number
  method: string
  reference_number: string | null
  paid_at: string
}

type Loan = {
  id: string
  principal_amount: number
  interest_rate: number
  term_months: number
  monthly_amortization: number
  status: string
  disbursed_at: string
  due_date: string | null
  created_at: string
  loan_payments: LoanPayment[]
}

const STATUS_CONFIG: Record<string, { label: string; dot: string; text: string; bg: string; border: string }> = {
  active:    { label: 'Active',    dot: 'bg-emerald-500', text: 'text-emerald-700 dark:text-emerald-400', bg: 'bg-emerald-500/10 dark:bg-emerald-400/10', border: 'border-emerald-500/30 dark:border-emerald-400/30' },
  overdue:   { label: 'Overdue',   dot: 'bg-[#A23B2E]', text: 'text-[#A23B2E] dark:text-[#F0897A]', bg: 'bg-[#A23B2E]/8  dark:bg-[#F0897A]/10',  border: 'border-[#A23B2E]/20 dark:border-[#F0897A]/20' },
  paid:      { label: 'Paid',      dot: 'bg-[#3B5FCB]', text: 'text-[#3B5FCB] dark:text-[#8FA9F5]', bg: 'bg-[#3B5FCB]/8  dark:bg-[#8FA9F5]/10',  border: 'border-[#3B5FCB]/20 dark:border-[#8FA9F5]/20' },
  pending:   { label: 'Pending',   dot: 'bg-[#C9A227]', text: 'text-[#8A6A0F] dark:text-[#E0BE5A]', bg: 'bg-[#C9A227]/8  dark:bg-[#E0BE5A]/10',  border: 'border-[#C9A227]/20 dark:border-[#E0BE5A]/20' },
  rejected:  { label: 'Rejected',  dot: 'bg-slate-400', text: 'text-slate-500',                      bg: 'bg-slate-100    dark:bg-white/5',          border: 'border-slate-200   dark:border-white/10' },
  cancelled: { label: 'Cancelled', dot: 'bg-slate-400', text: 'text-slate-500',                      bg: 'bg-slate-100    dark:bg-white/5',          border: 'border-slate-200   dark:border-white/10' },
}

type Installment = {
  loanId: string
  loanPrincipal: number
  installmentNo: number
  dueDate: Date
  amount: number
  isPaid: boolean
  isOverdue: boolean
}

function generateSchedule(loan: Loan): Installment[] {
  if (!loan.due_date) return []
  const paymentsMade = loan.loan_payments.length
  const firstDue = new Date(loan.due_date)
  const now = new Date()

  return Array.from({ length: loan.term_months }, (_, i) => {
    const dueDate = new Date(firstDue)
    dueDate.setMonth(dueDate.getMonth() + i)
    const isPaid = i < paymentsMade
    return {
      loanId: loan.id,
      loanPrincipal: loan.principal_amount,
      installmentNo: i + 1,
      dueDate,
      amount: loan.monthly_amortization,
      isPaid,
      isOverdue: !isPaid && dueDate.getTime() < now.getTime(),
    }
  })
}

function monthKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function groupByMonth(installments: Installment[]) {
  const map = new Map<string, Installment[]>()
  for (const inst of installments) {
    const key = monthKey(inst.dueDate)
    if (!map.has(key)) map.set(key, [])
    map.get(key)!.push(inst)
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, items]) => ({
      key,
      label: items[0].dueDate.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' }),
      items,
      loanCount: new Set(items.map(i => i.loanId)).size,
      unpaidCount: items.filter(i => !i.isPaid).length,
      total: items.reduce((s, i) => s + i.amount, 0),
      unpaidTotal: items.filter(i => !i.isPaid).reduce((s, i) => s + i.amount, 0),
      hasOverdue: items.some(i => i.isOverdue),
      allPaid: items.every(i => i.isPaid),
      earliestDueDate: items.reduce((min, i) => (i.dueDate < min ? i.dueDate : min), items[0].dueDate),
    }))
}

export default async function LoansPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: borrower } = await supabase
    .from('borrowers')
    .select('id, first_name, credit_limit')
    .eq('profile_id', user.id)
    .single()

  if (!borrower) redirect('/register')

  const { data: wallet } = await supabase
    .from('borrower_wallets')
    .select('balance')
    .eq('borrower_id', borrower.id)
    .single()

  const { data: loans } = await supabase
    .from('loans')
    .select(`
      id, principal_amount, interest_rate, term_months,
      monthly_amortization, status, disbursed_at, due_date, created_at,
      loan_payments (
        id, amount, method, reference_number, paid_at
      )
    `)
    .eq('borrower_id', borrower.id)
    .order('created_at', { ascending: false }) as { data: Loan[] | null }

  const allLoans = loans ?? []

  const activeLoans  = allLoans.filter(l => l.status === 'active' || l.status === 'overdue')
  const monthlyBuckets = groupByMonth(activeLoans.flatMap(generateSchedule))
  const closedLoans  = allLoans.filter(l => !['active','overdue'].includes(l.status))

  const totalOutstanding = activeLoans.reduce((s, l) => s + l.principal_amount, 0)
  const totalPaid        = allLoans.flatMap(l => l.loan_payments).reduce((s, p) => s + p.amount, 0)
  const totalLoans       = allLoans.length

  const tier = getTier(borrower.credit_limit ?? 0)

  return (
    // Padding ensures content is safe on mobile edges and scrolling past nav bars
    <div className={`${fraunces.variable} ${mono.variable} max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-[max(env(safe-area-inset-bottom),6rem)]`}>

      {/* ── Page header ── */}
      <div className="mb-6 sm:mb-8 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--money-green)] dark:text-[#3ED9BE] mb-1.5">
            Loan History
          </p>
          <h1
            className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Your Loans
          </h1>
        </div>
        <Link
          href="/apply"
          className="inline-flex items-center justify-center gap-2 px-6 py-3.5 sm:py-3 rounded-xl text-[14px] font-extrabold text-white bg-[var(--money-green)] hover:brightness-110 transition-all shadow-md w-full sm:w-auto"
        >
          + Request a loan
        </Link>
      </div>

      {/* ── Summary strip ── */}
      {/* Mobile: Grid-cols-2 with Outstanding taking full width. Desktop: 3 equal cols */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4 mb-8 sm:mb-10">
        {[
          { label: 'Outstanding',    value: `₱${totalOutstanding.toLocaleString('en-PH')}`, sub: `across ${activeLoans.length} active loan${activeLoans.length !== 1 ? 's' : ''}` },
          { label: 'Total Paid',     value: `₱${totalPaid.toLocaleString('en-PH')}`,        sub: 'lifetime payments' },
          { label: 'Loans Taken',    value: totalLoans.toString(),                          sub: 'all time' },
        ].map((s, idx) => (
          <div
            key={s.label}
            className={`rounded-2xl p-5 sm:p-6 border border-slate-200/70 dark:border-white/[0.06] bg-white dark:bg-white/[0.02] shadow-sm flex flex-col justify-between ${idx === 0 ? 'col-span-2 sm:col-span-1' : ''}`}
          >
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 dark:text-neutral-500 mb-2 sm:mb-3">
              {s.label}
            </p>
            <p
              className="font-mono text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white tabular-nums leading-none mb-1.5"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {s.value}
            </p>
            <p className="text-[11px] sm:text-[12px] text-slate-500 dark:text-neutral-500">{s.sub}</p>
          </div>
        ))}
      </div>

      {/* ── Active / overdue loans (Grouped) ── */}
      {monthlyBuckets.length > 0 && (() => {
        const unpaidBuckets = monthlyBuckets.filter(b => !b.allPaid)
        const [nextDue, ...restBuckets] = unpaidBuckets
        const paidBuckets = monthlyBuckets.filter(b => b.allPaid)

        return (
          <div className="mb-10 sm:mb-12">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-600 dark:text-neutral-400">
                Payments Due
              </p>
            </div>

            {/* ── Hero: next payment due, bundled ── */}
            {nextDue && (
              <div
                className={`relative rounded-3xl overflow-hidden p-6 sm:p-8 mb-4 shadow-lg ${
                  nextDue.hasOverdue
                    ? 'bg-gradient-to-br from-[#A23B2E] to-[#6b2419]'
                    : 'bg-gradient-to-br from-[#0d3d36] to-[#04120f]'
                }`}
              >
                <div
                  className="absolute inset-0 opacity-[0.15] mix-blend-overlay pointer-events-none"
                  style={{ background: 'conic-gradient(from 200deg at 80% 15%, #3ED9BE, transparent 35%, #3ED9BE 55%, transparent 80%, #3ED9BE)' }}
                />
                <div className="relative flex flex-col sm:flex-row sm:items-end sm:justify-between gap-6">
                  <div>
                    <span
                      className={`inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.15em] px-3 py-1.5 rounded-full mb-4 ${
                        nextDue.hasOverdue ? 'bg-white/15 text-white' : 'bg-white/10 text-[#3ED9BE]'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${nextDue.hasOverdue ? 'bg-[#F0897A]' : 'bg-[#3ED9BE]'}`} />
                      {nextDue.hasOverdue ? 'Overdue payment' : 'Due next'}
                    </span>
                    <p className="text-[13px] font-medium text-white/60 mb-1">{nextDue.label}</p>
                    <p
                      className="font-mono text-4xl sm:text-5xl font-semibold tabular-nums text-white tracking-tight"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      ₱{nextDue.unpaidTotal.toLocaleString('en-PH')}
                    </p>
                    <p className="text-[13px] text-white/50 mt-2">
                      Combined across {nextDue.loanCount} loan{nextDue.loanCount !== 1 ? 's' : ''}
                    </p>
                  </div>

                  <PayBundleModal
                    allocations={nextDue.items
                      .filter(i => !i.isPaid)
                      .map(i => ({ loan_id: i.loanId, amount: i.amount, loanPrincipal: i.loanPrincipal, installmentNo: i.installmentNo }))}
                    totalAmount={nextDue.unpaidTotal}
                    walletBalance={wallet?.balance ?? 0}
                    monthLabel={nextDue.label}
                    loanCount={nextDue.loanCount}
                  />
                </div>
              </div>
            )}

            {/* ── Upcoming months (compact, bundled) ── */}
            {restBuckets.length > 0 && (
              <div className="rounded-2xl border border-slate-200 dark:border-white/[0.06] bg-white dark:bg-white/[0.02] divide-y divide-slate-100 dark:divide-white/[0.04] overflow-hidden shadow-sm">
                {restBuckets.map(bucket => (
                  <div key={bucket.key} className="flex items-center justify-between px-5 sm:px-6 py-4">
                    <div>
                      <p className="text-[14px] font-semibold text-slate-800 dark:text-neutral-200">{bucket.label}</p>
                      <p className="text-[11px] text-slate-400 dark:text-neutral-500">
                        {bucket.loanCount} loan{bucket.loanCount !== 1 ? 's' : ''} bundled
                      </p>
                    </div>
                    <span className="font-mono text-[16px] font-bold tabular-nums text-slate-700 dark:text-neutral-300" style={{ fontFamily: 'var(--font-mono)' }}>
                      ₱{bucket.unpaidTotal.toLocaleString('en-PH')}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* ── Fully paid months, tucked away ── */}
            {paidBuckets.length > 0 && (
              <p className="text-[12px] text-slate-400 dark:text-neutral-500 mt-3 px-1">
                {paidBuckets.length} month{paidBuckets.length !== 1 ? 's' : ''} fully settled
              </p>
            )}
          </div>
        )
      })()}

      {/* ── Loan history table ── */}
      <div className="rounded-2xl bg-white dark:bg-white/[0.02] border border-slate-200 dark:border-white/[0.05] shadow-sm overflow-hidden">
        {/* Receipt top edge */}
        <div className="h-3 w-full bg-slate-50 dark:bg-[#030303]" style={{
          backgroundImage: 'radial-gradient(circle at 10px 0, transparent 9px, var(--tw-receipt-bg, #fff) 9px)',
          backgroundSize: '20px 20px', backgroundRepeat: 'repeat-x',
        }} />

        <div className="flex items-center justify-between px-5 sm:px-7 py-4 sm:py-5 border-b border-dashed border-slate-200 dark:border-white/[0.08]">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">All Loans</h2>
            <p className="text-[12px] text-slate-400 dark:text-neutral-600 mt-0.5">{totalLoans} total · {closedLoans.length} closed</p>
          </div>
        </div>

        {allLoans.length > 0 ? (
          <>
            {/* Desktop header row (hidden on mobile to prevent squishing) */}
            <div className="hidden sm:grid grid-cols-[1fr_auto_auto_auto] gap-4 px-7 py-3 border-b border-slate-100 dark:border-white/[0.04]">
              {['Loan', 'Term', 'Monthly', 'Status'].map(h => (
                <p key={h} className="text-[10px] font-bold uppercase tracking-[0.15em] text-slate-400 dark:text-neutral-600 first:text-left text-right">{h}</p>
              ))}
            </div>

            <div className="divide-y divide-slate-100 dark:divide-white/[0.04]">
              {allLoans.map(loan => {
                const cfg = STATUS_CONFIG[loan.status] ?? STATUS_CONFIG.rejected
                const paymentsOnLoan = loan.loan_payments.reduce((s, p) => s + p.amount, 0)

                return (
                  // Mobile: 2-column layout (Info left, Status right). Desktop: 4-column layout
                  <div
                    key={loan.id}
                    className="grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_auto_auto_auto] gap-3 sm:gap-4 items-center px-5 sm:px-7 py-4 sm:py-5 hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 mb-1 sm:mb-0.5">
                        <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${cfg.dot}`} />
                        <p className="font-mono text-[14px] font-semibold text-slate-800 dark:text-neutral-200 tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
                          ₱{loan.principal_amount.toLocaleString('en-PH')}
                        </p>
                        <span className="text-[11px] text-slate-400 dark:text-neutral-600">
                          @ {loan.interest_rate}%
                        </span>
                      </div>
                      
                      {/* Mobile-only injection: Shows Term & Monthly under the amount */}
                      <p className="sm:hidden font-mono text-[11px] text-slate-500 dark:text-neutral-500 pl-3.5 mb-1">
                        {loan.term_months} mos · ₱{loan.monthly_amortization.toLocaleString('en-PH')}/mo
                      </p>

                      <p className="font-mono text-[11px] text-slate-400 dark:text-neutral-600 pl-3.5" style={{ fontFamily: 'var(--font-mono)' }}>
                        {new Date(loan.disbursed_at).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}
                        {loan.status === 'paid' && paymentsOnLoan > 0 && (
                          <span className="ml-2 text-[#3B5FCB] dark:text-[#8FA9F5]">
                            · ₱{paymentsOnLoan.toLocaleString('en-PH')} paid
                          </span>
                        )}
                      </p>
                    </div>

                    {/* Desktop-only individual columns */}
                    <p className="hidden sm:block font-mono text-[13px] text-slate-600 dark:text-neutral-400 tabular-nums text-right" style={{ fontFamily: 'var(--font-mono)' }}>
                      {loan.term_months}mo
                    </p>

                    <p className="hidden sm:block font-mono text-[13px] font-medium text-slate-800 dark:text-neutral-200 tabular-nums text-right" style={{ fontFamily: 'var(--font-mono)' }}>
                      ₱{loan.monthly_amortization.toLocaleString('en-PH')}
                    </p>

                    <div className="text-right">
                      <span className={`inline-block text-[10px] font-bold uppercase tracking-[0.12em] px-2.5 py-1 rounded-full border text-center ${cfg.text} ${cfg.bg} ${cfg.border}`}>
                        {cfg.label}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center py-20 gap-3 px-4 text-center">
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.06] mb-2">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" className="text-slate-300 dark:text-neutral-600" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
              </svg>
            </div>
            <p className="text-[15px] font-semibold text-slate-600 dark:text-neutral-400">No loans yet</p>
            <p className="text-[13px] text-slate-400 dark:text-neutral-600 max-w-xs leading-relaxed">
              You have ₱{(borrower.credit_limit ?? 0).toLocaleString('en-PH')} available whenever you need it.
            </p>
            <Link
              href="/apply"
              className="mt-3 inline-flex items-center gap-2 px-6 py-3 rounded-xl text-[14px] font-extrabold text-white bg-[var(--money-green)] hover:brightness-110 transition-all shadow-md"
            >
              Request your first loan →
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}