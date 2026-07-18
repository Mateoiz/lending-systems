// src/app/(borrower)/loans/page.tsx
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Fraunces, JetBrains_Mono } from 'next/font/google'
import PayBundleModal from './PayBundleModal'

const fraunces = Fraunces({ subsets: ['latin'], weight: ['400', '500', '600', '700', '900'], style: ['normal', 'italic'], variable: '--font-display' })
const mono = JetBrains_Mono({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-mono' })

// ─── Tier config (Synchronized with Wallet) ───────────────────────────────────
const TIERS = [
  { name: 'Starter',  min: 0,      max: 10_000,  accent: '#8FA9F5', ink: '#1c2340', seal: '☆', gradient: 'linear-gradient(135deg,#131722 0%,#1e243b 50%,#121520 100%)' },
  { name: 'Silver',   min: 10_000, max: 30_000,  accent: '#C7CDD6', ink: '#2b2f38', seal: '✦', gradient: 'linear-gradient(135deg,#1e2128 0%,#3a3f4d 50%,#181a20 100%)' },
  { name: 'Gold',     min: 30_000, max: 60_000,  accent: '#F3D27A', ink: '#3a2c08', seal: '✧', gradient: 'linear-gradient(135deg,#241b0c 0%,#4a3610 50%,#1a1307 100%)' },
  { name: 'Platinum', min: 60_000, max: Infinity, accent: '#3ED9BE', ink: '#04231d', seal: '✪', gradient: 'linear-gradient(135deg,#041815 0%,#0a3830 50%,#03100e 100%)' },
] as const

function getTier(limit: number) {
  return TIERS.find(t => limit >= t.min && limit < t.max) ?? TIERS[TIERS.length - 1]
}

// ─── Types ────────────────────────────────────────────────────────────────────
type LoanPayment = { id: string; amount: number; method: string; reference_number: string | null; paid_at: string }
type Loan = {
  id: string; principal_amount: number; interest_rate: number; term_months: number
  monthly_amortization: number; status: string; disbursed_at: string; due_date: string | null
  created_at: string; loan_payments: LoanPayment[]
}

const STATUS_CONFIG: Record<string, { label: string; dot: string; text: string; bg: string; border: string }> = {
  active:    { label: 'Active',    dot: 'bg-emerald-500', text: 'text-emerald-700 dark:text-emerald-400', bg: 'bg-emerald-500/10 dark:bg-emerald-400/10', border: 'border-emerald-500/30 dark:border-emerald-400/30' },
  overdue:   { label: 'Overdue',   dot: 'bg-[#F43F5E]',   text: 'text-[#F43F5E] dark:text-[#FB7185]',    bg: 'bg-[#F43F5E]/10 dark:bg-[#FB7185]/10',  border: 'border-[#F43F5E]/30 dark:border-[#FB7185]/30' },
  paid:      { label: 'Paid',      dot: 'bg-[#3B5FCB]',   text: 'text-[#3B5FCB] dark:text-[#8FA9F5]',    bg: 'bg-[#3B5FCB]/10 dark:bg-[#8FA9F5]/10',  border: 'border-[#3B5FCB]/30 dark:border-[#8FA9F5]/30' },
  pending:   { label: 'Pending',   dot: 'bg-[#C9A227]',   text: 'text-[#8A6A0F] dark:text-[#E0BE5A]',    bg: 'bg-[#C9A227]/10 dark:bg-[#E0BE5A]/10',  border: 'border-[#C9A227]/30 dark:border-[#E0BE5A]/30' },
  rejected:  { label: 'Rejected',  dot: 'bg-slate-400',   text: 'text-slate-500',                        bg: 'bg-slate-100 dark:bg-white/5',          border: 'border-slate-200 dark:border-white/10' },
  cancelled: { label: 'Cancelled', dot: 'bg-slate-400',   text: 'text-slate-500',                        bg: 'bg-slate-100 dark:bg-white/5',          border: 'border-slate-200 dark:border-white/10' },
}

// ─── Installment helpers ──────────────────────────────────────────────────────
type Installment = { loanId: string; loanPrincipal: number; installmentNo: number; dueDate: Date; amount: number; isPaid: boolean; isOverdue: boolean }

function addMonths(base: Date, months: number): Date {
  const d = new Date(base)
  const targetMonth = d.getMonth() + months
  d.setMonth(targetMonth)
  const expected = ((base.getMonth() + months) % 12 + 12) % 12
  if (d.getMonth() !== expected) d.setDate(0)
  return d
}

/**
 * How many installments has this loan's payment history covered?
 *
 * The old approach (Math.floor(totalPaid / amortization)) silently breaks when:
 *   • payments include floating-point rounding differences (e.g. 1749.999 vs 1750)
 *   • a borrower overpays an installment by a few pesos
 *   • amortization is 0 (division by zero → Infinity)
 *
 * This version adds a tolerance of ₱0.50 per installment so small rounding
 * gaps don't leave an installment perpetually "unpaid".
 */
const AMORT_TOLERANCE = 0.50 // pesos

function countCoveredInstallments(totalPaid: number, amortization: number, termMonths: number): number {
  if (amortization <= 0) return 0
  let covered = 0
  let remaining = totalPaid
  while (covered < termMonths && remaining >= amortization - AMORT_TOLERANCE) {
    remaining -= amortization
    covered++
  }
  return covered
}

function generateSchedule(loan: Loan): Installment[] {
  if (!loan.due_date) return []

  const totalPaid         = loan.loan_payments.reduce((s, p) => s + p.amount, 0)
  const installmentsCovered = countCoveredInstallments(
    totalPaid,
    loan.monthly_amortization,
    loan.term_months,
  )

  const firstDue = new Date(loan.due_date)
  const now = new Date()

  return Array.from({ length: loan.term_months }, (_, i) => {
    const dueDate = addMonths(firstDue, i)
    const isPaid  = i < installmentsCovered
    return {
      loanId:        loan.id,
      loanPrincipal: loan.principal_amount,
      installmentNo: i + 1,
      dueDate,
      amount:        loan.monthly_amortization,
      isPaid,
      isOverdue:     !isPaid && dueDate < now,
    }
  })
}

function monthKey(d: Date) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` }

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
      label:           items[0].dueDate.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' }),
      shortLabel:      items[0].dueDate.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' }),
      items,
      loanCount:       new Set(items.map(i => i.loanId)).size,
      unpaidCount:     items.filter(i => !i.isPaid).length,
      total:           items.reduce((s, i) => s + i.amount, 0),
      unpaidTotal:     items.filter(i => !i.isPaid).reduce((s, i) => s + i.amount, 0),
      hasOverdue:      items.some(i => i.isOverdue),
      allPaid:         items.every(i => i.isPaid),
      earliestDueDate: items.reduce((min, i) => (i.dueDate < min ? i.dueDate : min), items[0].dueDate),
    }))
}

function daysOverdue(items: Installment[]): number {
  const now     = new Date()
  const overdue = items.filter(i => !i.isPaid && i.dueDate < now)
  if (overdue.length === 0) return 0
  const earliest = overdue.reduce((min, i) => (i.dueDate < min ? i.dueDate : min), overdue[0].dueDate)
  return Math.max(0, Math.floor((now.getTime() - earliest.getTime()) / 86_400_000))
}

function fmt(n: number)    { return n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }
function fmtInt(n: number) { return n.toLocaleString('en-PH') }

function Peso({ className = '' }: { className?: string }) {
  return (
    <span className={className} style={{ fontFamily: 'ui-sans-serif, system-ui, -apple-system, sans-serif', fontVariantNumeric: 'normal' }} aria-hidden="true">
      ₱
    </span>
  )
}

function Perforation({ className = '' }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`h-5 w-full relative ${className}`} style={{
      backgroundImage: 'radial-gradient(circle 6px at 16px 10px, var(--ledger-punch-through, transparent) 6px, transparent 6.5px)',
      backgroundSize: '32px 20px', backgroundRepeat: 'repeat-x',
    }}>
      <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-current opacity-20 -z-10" />
    </div>
  )
}

function InkStamp({ label, tone }: { label: string; tone: 'ok' | 'due' | 'overdue' }) {
  const colors = { ok: { border: '#1E8F6F', text: '#1E8F6F' }, due: { border: '#3ED9BE', text: '#0d3d36' }, overdue: { border: '#FB7185', text: '#FB7185' } }[tone]
  return (
    <span className="inline-flex items-center justify-center rounded-sm border-2 px-3 py-1 text-[11px] font-black uppercase tracking-[0.25em] -rotate-3 select-none backdrop-blur-md" style={{ borderColor: colors.border, color: colors.text, fontFamily: 'var(--font-mono)', boxShadow: `0 0 0 1px ${colors.border}33 inset, 0 0 10px ${colors.border}40` }}>
      {label}
    </span>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default async function LoansPage() {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) redirect('/login')

  const { data: borrower, error: borrowerError } = await supabase
    .from('borrowers')
    .select('id, first_name, credit_limit')
    .eq('profile_id', user.id)
    .single()

  if (borrowerError || !borrower) redirect('/register')

  // ── Sync loan statuses before rendering ──────────────────────────────────
  // This single RPC call reconciles active → overdue and active/overdue → paid
  // based on real payment totals, so the page always reflects the true state.
  // It's cheap: only loans that have actually changed get an UPDATE.
  const { error: syncError } = await supabase.rpc('sync_loan_statuses', {
    p_borrower_id: borrower.id,
  })
  if (syncError) console.error('[LoansPage] sync_loan_statuses failed:', syncError.message)

  const [{ data: wallet, error: walletError }, loansResult] = await Promise.all([
    supabase.from('borrower_wallets').select('balance').eq('borrower_id', borrower.id).single(),
    supabase
      .from('loans')
      .select(`id, principal_amount, interest_rate, term_months, monthly_amortization, status, disbursed_at, due_date, created_at, loan_payments ( id, amount, method, reference_number, paid_at )`)
      .eq('borrower_id', borrower.id)
      .order('created_at', { ascending: false }),
  ])

  if (walletError && walletError.code !== 'PGRST116') console.error('[loans] wallet fetch failed:', walletError.message)

  const loans      = loansResult.data as Loan[] | null
  const loansError = loansResult.error
  const allLoans   = loansError ? [] : (loans ?? [])
  const walletBalance = wallet?.balance ?? 0

  const activeLoans = allLoans.filter(l => l.status === 'active' || l.status === 'overdue')
  const closedLoans = allLoans.filter(l => !['active', 'overdue'].includes(l.status))

  const totalOutstanding = activeLoans.reduce((s, l) => {
    const paid     = l.loan_payments.reduce((ps, p) => ps + p.amount, 0)
    const totalDue = l.monthly_amortization * l.term_months
    return s + Math.max(0, totalDue - paid)
  }, 0)

  const allInstallments = activeLoans.flatMap(generateSchedule)
  const monthlyBuckets  = groupByMonth(allInstallments)

  const totalPaid  = allLoans.flatMap(l => l.loan_payments).reduce((s, p) => s + p.amount, 0)
  const totalLoans = allLoans.length

  const tier         = getTier(borrower.credit_limit ?? 0)
  const overdueCount = allInstallments.filter(i => i.isOverdue).length

  return (
    <div className={`${fraunces.variable} ${mono.variable} relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 pb-24`} style={{ ['--page-bg' as string]: 'var(--background)' }}>
      
      {/* ── Page header ── */}
      <div className="mb-10 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-6">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-[var(--money-green)] dark:text-[#3ED9BE] font-mono">
              Loan Ledger
            </p>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.2em] px-2.5 py-0.5 rounded-full border shadow-sm font-mono backdrop-blur-md" style={{ color: tier.accent, borderColor: `${tier.accent}55`, background: `${tier.accent}15` }}>
              <span aria-hidden="true" className="text-[11px]">{tier.seal}</span> {tier.name}
            </span>
          </div>
          <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-slate-900 dark:text-white" style={{ fontFamily: 'var(--font-display)' }}>
            Your Facilities
          </h1>
          {overdueCount > 0 && (
            <p className="mt-3 text-[13px] text-rose-600 dark:text-rose-400 font-medium flex items-center gap-2 bg-rose-500/10 px-3 py-1.5 rounded-lg border border-rose-500/20 inline-flex">
              <span className="w-2 h-2 rounded-full bg-rose-500 dark:bg-rose-400 animate-pulse shadow-[0_0_8px_rgba(244,63,94,0.8)]" />
              {overdueCount} overdue installment{overdueCount !== 1 ? 's' : ''} require immediate attention
            </p>
          )}
        </div>
        <Link href="/apply" className="group inline-flex items-center justify-center gap-2.5 px-7 py-4 sm:py-3.5 rounded-xl text-[14px] font-black uppercase tracking-wide text-slate-900 bg-[var(--money-green)] dark:bg-[#3ED9BE] hover:brightness-110 active:scale-[0.98] transition-all shadow-[0_8px_20px_rgba(20,107,92,0.2)] dark:shadow-[0_8px_20px_rgba(62,217,190,0.2)] w-full sm:w-auto overflow-hidden">
          <span className="relative z-10 flex items-center gap-2">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="transition-transform group-hover:rotate-90 duration-300"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            New Request
          </span>
          <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300 pointer-events-none" />
        </Link>
      </div>

      {loansError && (
        <div className="mb-8 flex items-center gap-3 px-5 py-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-400 text-[13px] font-medium shadow-sm">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="shrink-0"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          System temporarily unavailable. Cannot retrieve ledger records at this time.
        </div>
      )}

      {/* ── Summary strip ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-12">
        {[
          { label: 'Total Outstanding', value: totalOutstanding, sub: `Across ${activeLoans.length} active obligation${activeLoans.length !== 1 ? 's' : ''}`, highlight: totalOutstanding > 0 },
          { label: 'Settled Capital', value: totalPaid, sub: 'Lifetime contributions', highlight: false },
          { label: 'Total Facilities', value: totalLoans, sub: 'Initiated all-time', highlight: false },
        ].map((s, idx) => (
          <div key={s.label} className={`relative rounded-3xl p-6 sm:p-7 border overflow-hidden transition-all duration-300
              ${s.highlight ? 'border-[var(--money-green)]/30 bg-[var(--money-green)]/[0.04] dark:bg-[#3ED9BE]/[0.05] shadow-[0_8px_30px_rgba(20,107,92,0.08)] dark:shadow-[0_8px_30px_rgba(62,217,190,0.08)]' : 'border-slate-200/80 dark:border-white/[0.08] bg-white/50 dark:bg-[#12151f]/50 shadow-sm backdrop-blur-sm'}
              ${idx === 0 ? 'col-span-2 sm:col-span-1' : ''}
            `}
          >
            <div className="absolute inset-0 opacity-[0.03] dark:opacity-[0.04] pointer-events-none" style={{ backgroundImage: 'linear-gradient(currentColor 1px,transparent 1px),linear-gradient(90deg,currentColor 1px,transparent 1px)', backgroundSize: '24px 24px' }} />
            <div className="relative z-10">
              <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-slate-500 dark:text-neutral-500 mb-3 font-mono">
                {s.label}
              </p>
              <p className="font-mono text-3xl sm:text-4xl font-semibold text-slate-900 dark:text-white tabular-nums tracking-tight mb-2">
                {s.label !== 'Total Facilities' && <Peso className="mr-0.5" />}{s.label === 'Total Facilities' ? s.value : fmtInt(Math.round(Number(s.value)))}
              </p>
              <p className="text-[12px] text-slate-500 dark:text-neutral-500 font-medium">{s.sub}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Active / overdue loans (Grouped by month) ── */}
      {monthlyBuckets.length > 0 && (() => {
        const unpaidBuckets = monthlyBuckets.filter(b => !b.allPaid)
        const [nextDue, ...restBuckets] = unpaidBuckets
        const paidBuckets = monthlyBuckets.filter(b => b.allPaid)
        const overdueDays = nextDue ? daysOverdue(nextDue.items) : 0

        return (
          <div className="mb-14">
            <div className="flex items-center gap-3 mb-6 pl-1">
              <div className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)] animate-pulse" />
              <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-slate-600 dark:text-neutral-400 font-mono">
                Upcoming Liabilities
              </p>
            </div>

            {/* ── Hero: next payment due (Bonded Tear-off Certificate) ── */}
            {nextDue && (
              <div className="mb-8 shadow-[0_15px_40px_-10px_rgba(0,0,0,0.3)] rounded-[2rem] overflow-hidden border border-slate-900/10 dark:border-white/10 relative">
                
                <div className={`relative p-8 sm:p-10 ${nextDue.hasOverdue ? 'bg-gradient-to-br from-[#802419] to-[#3a0d07]' : 'bg-gradient-to-br from-[#0d3d36] via-[#0a2e28] to-[#04120f]'}`}>
                  
                  <div className="absolute top-0 right-0 w-96 h-96 bg-white opacity-[0.04] blur-[80px] rounded-full pointer-events-none" />
                  <div className="absolute inset-0 opacity-[0.1] mix-blend-overlay pointer-events-none" style={{ background: `conic-gradient(from 200deg at 80% 15%,${nextDue.hasOverdue ? '#FB7185' : tier.accent},transparent 35%,${nextDue.hasOverdue ? '#FB7185' : tier.accent} 55%,transparent 80%,${nextDue.hasOverdue ? '#FB7185' : tier.accent})` }} />
                  <div className="absolute inset-0 opacity-[0.05] pointer-events-none" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,1) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,1) 1px,transparent 1px)', backgroundSize: '32px 32px' }} />

                  <div className="relative flex flex-col sm:flex-row sm:items-end sm:justify-between gap-8 z-10">
                    <div>
                      <div className="flex items-center gap-4 mb-6">
                        <InkStamp label={nextDue.hasOverdue ? 'Overdue' : 'Due Next'} tone={nextDue.hasOverdue ? 'overdue' : 'due'} />
                        {nextDue.hasOverdue && overdueDays > 0 && (
                          <span className="text-[12px] font-mono font-bold text-rose-300 tracking-wider">
                            {overdueDays} DAY{overdueDays !== 1 ? 'S' : ''} DELINQUENT
                          </span>
                        )}
                      </div>

                      <p className="text-[14px] font-medium text-white/60 mb-2 uppercase tracking-widest font-mono">{nextDue.label}</p>
                      <p className="font-mono text-5xl sm:text-6xl font-black tabular-nums text-white tracking-tighter drop-shadow-lg">
                        <Peso className="mr-1 text-4xl sm:text-5xl align-top" />{fmt(nextDue.unpaidTotal)}
                      </p>
                      <p className="text-[13px] text-white/60 mt-3 font-medium">
                        Consolidated {nextDue.unpaidCount} installment{nextDue.unpaidCount !== 1 ? 's' : ''} across {nextDue.loanCount} facility{nextDue.loanCount !== 1 ? 's' : ''}
                      </p>

                      {nextDue.items.filter(i => !i.isPaid).length > 1 && (
                        <div className="mt-5 flex flex-wrap gap-2.5">
                          {nextDue.items.filter(i => !i.isPaid).map(i => (
                            <span key={`${i.loanId}-${i.installmentNo}`} className="text-[11px] font-mono font-bold px-3 py-1.5 rounded-lg border border-white/10 bg-white/[0.06] text-white/80 shadow-sm">
                              Facility <Peso />{fmtInt(i.loanPrincipal)} (Inst #{i.installmentNo}) · <Peso />{fmtInt(i.amount)}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <PayBundleModal
                      allocations={nextDue.items.filter(i => !i.isPaid).map(i => ({ loan_id: i.loanId, amount: i.amount, loanPrincipal: i.loanPrincipal, installmentNo: i.installmentNo }))}
                      totalAmount={nextDue.unpaidTotal}
                      walletBalance={walletBalance}
                      monthLabel={nextDue.label}
                      loanCount={nextDue.loanCount}
                      isOverdue={nextDue.hasOverdue}
                      accent={nextDue.hasOverdue ? '#FB7185' : tier.accent}
                    />
                  </div>
                </div>

                <div className={nextDue.hasOverdue ? 'text-[#3a0d07]' : 'text-[#04120f]'} style={{ ['--ledger-punch-through' as string]: 'var(--page-bg, #F4F0E6)' }}>
                  <Perforation className={nextDue.hasOverdue ? 'bg-gradient-to-br from-[#802419] to-[#3a0d07]' : 'bg-gradient-to-br from-[#0d3d36] via-[#0a2e28] to-[#04120f]'} />
                </div>
              </div>
            )}

            {!nextDue && unpaidBuckets.length === 0 && monthlyBuckets.length > 0 && (
              <div className="flex items-center gap-4 px-6 py-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-[14px] font-bold tracking-wide mb-8 shadow-sm">
                <div className="w-8 h-8 rounded-full bg-emerald-500/20 flex items-center justify-center">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                </div>
                All scheduled obligations settled.
              </div>
            )}

            {/* ── Upcoming months ── */}
            {restBuckets.length > 0 && (
              <div className="rounded-3xl border border-slate-200/80 dark:border-white/[0.08] bg-white/50 dark:bg-[#12151f]/50 backdrop-blur-sm shadow-sm overflow-hidden flex flex-col">
                <div className="px-6 py-4 bg-slate-100/50 dark:bg-white/[0.02] border-b border-slate-200/60 dark:border-white/[0.06]">
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 dark:text-neutral-500 font-mono">Future Schedule</p>
                </div>
                <div className="divide-y divide-dashed divide-slate-200 dark:divide-white/[0.08]">
                  {restBuckets.map((bucket, idx) => (
                    <div key={bucket.key} className="flex items-center justify-between px-6 py-5 hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-colors group cursor-default">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-slate-200/50 dark:bg-white/[0.04] text-slate-500 dark:text-neutral-400 text-[12px] font-bold font-mono group-hover:scale-110 transition-transform">
                          +{idx + 1}M
                        </div>
                        <div>
                          <p className="text-[14px] font-bold tracking-wide text-slate-900 dark:text-white uppercase font-mono">{bucket.label}</p>
                          <p className="text-[12px] text-slate-500 dark:text-neutral-500 mt-0.5">
                            {bucket.loanCount} integrated facility payment{bucket.loanCount !== 1 ? 's' : ''}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-[16px] font-black tabular-nums text-slate-800 dark:text-neutral-200 tracking-tight group-hover:text-slate-900 dark:group-hover:text-white transition-colors">
                        <Peso className="mr-0.5" />{fmt(bucket.unpaidTotal)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {paidBuckets.length > 0 && (
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-neutral-500 mt-4 pl-2 flex items-center gap-2">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                {paidBuckets.length} cycle{paidBuckets.length !== 1 ? 's' : ''} previously cleared
              </p>
            )}
          </div>
        )
      })()}

      {/* ── Loan history table ── */}
      <div className="rounded-[2rem] bg-white/80 dark:bg-[#12151f]/80 backdrop-blur-md border border-slate-200/80 dark:border-white/[0.08] shadow-[0_10px_40px_rgba(0,0,0,0.04)] overflow-hidden">
        <div className="flex items-center justify-between px-6 sm:px-8 py-6 border-b border-slate-200/60 dark:border-white/[0.06]">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white" style={{ fontFamily: 'var(--font-display)' }}>Master Ledger</h2>
            <p className="text-[13px] font-medium text-slate-500 dark:text-neutral-500 mt-1">
              {totalLoans} total entries · {activeLoans.length} active obligations
            </p>
          </div>
          {totalLoans > 0 && (
            <div className="hidden sm:flex flex-col items-end">
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 dark:text-neutral-500 font-mono mb-1">Lifetime Reimbursed</span>
              <span className="font-mono text-lg font-black text-slate-800 dark:text-neutral-200"><Peso />{fmt(totalPaid)}</span>
            </div>
          )}
        </div>

        {allLoans.length > 0 ? (
          <>
            <div className="hidden sm:grid grid-cols-[1.5fr_1fr_1fr_1.5fr_auto] gap-4 px-8 py-4 bg-slate-50/50 dark:bg-white/[0.02] border-b border-slate-200/60 dark:border-white/[0.06]">
              {['Principal / Issued', 'Duration', 'Amortization', 'Settlement Progress', 'Status'].map(h => (
                <p key={h} className={`text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 dark:text-neutral-500 font-mono ${h === 'Status' ? 'text-right' : 'text-left'}`}>{h}</p>
              ))}
            </div>

            <div className="divide-y divide-slate-100 dark:divide-white/[0.04]">
              {allLoans.map(loan => {
                const cfg                 = STATUS_CONFIG[loan.status] ?? STATUS_CONFIG.rejected
                const paymentsOnLoan      = loan.loan_payments.reduce((s, p) => s + p.amount, 0)
                const installmentsCovered = countCoveredInstallments(
                  paymentsOnLoan,
                  loan.monthly_amortization,
                  loan.term_months,
                )

                return (
                  <div key={loan.id} className="grid grid-cols-[1fr_auto] sm:grid-cols-[1.5fr_1fr_1fr_1.5fr_auto] gap-4 items-center px-6 sm:px-8 py-5 sm:py-6 hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-colors group">
                    
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 mb-1.5">
                        <p className="font-mono text-[16px] font-black text-slate-900 dark:text-white tabular-nums tracking-tight"><Peso />{fmtInt(loan.principal_amount)}</p>
                        <span className="text-[11px] font-bold text-slate-400 dark:text-neutral-600 bg-slate-100 dark:bg-white/10 px-2 py-0.5 rounded-md font-mono">@{loan.interest_rate}%</span>
                      </div>
                      <p className="font-mono text-[11px] font-medium text-slate-500 dark:text-neutral-500 uppercase tracking-wider">
                        {new Date(loan.disbursed_at).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}
                      </p>
                      
                      <div className="sm:hidden mt-3 mb-1">
                        <p className="font-mono text-[12px] font-bold text-slate-700 dark:text-neutral-300">{loan.term_months} MOS · <Peso />{fmtInt(loan.monthly_amortization)}/MO</p>
                      </div>
                      {(loan.status === 'active' || loan.status === 'overdue') && (
                        <div className="sm:hidden mt-2 flex items-center gap-2">
                          <div className="flex gap-[2px] flex-1 max-w-[120px]">
                            {Array.from({ length: Math.min(loan.term_months, 12) }, (_, i) => {
                              const bucketCovered = loan.term_months <= 12 ? i < installmentsCovered : (i + 1) / 12 <= installmentsCovered / loan.term_months
                              return <div key={i} className="h-1.5 flex-1 rounded-full" style={{ background: bucketCovered ? (loan.status === 'overdue' && i === installmentsCovered - 1 ? '#FB7185' : '#3ED9BE') : 'var(--seg-empty, rgba(148,163,184,0.3))' }} />
                            })}
                          </div>
                          <span className="text-[10px] font-bold font-mono text-slate-500">{installmentsCovered}/{loan.term_months}</span>
                        </div>
                      )}
                    </div>

                    <div className="hidden sm:block">
                      <p className="font-mono text-[14px] font-bold text-slate-700 dark:text-neutral-300">{loan.term_months} Months</p>
                    </div>

                    <div className="hidden sm:block">
                      <p className="font-mono text-[14px] font-black text-slate-900 dark:text-white tabular-nums"><Peso />{fmtInt(loan.monthly_amortization)}</p>
                    </div>

                    <div className="hidden sm:flex flex-col gap-2 max-w-[160px]">
                      {(loan.status === 'active' || loan.status === 'overdue' || loan.status === 'paid') ? (
                        <>
                          <div className="flex gap-1 w-full">
                            {Array.from({ length: Math.min(loan.term_months, 12) }, (_, i) => {
                              const bucketCovered = loan.term_months <= 12 ? i < installmentsCovered : (i + 1) / 12 <= installmentsCovered / loan.term_months
                              return <div key={i} className="h-2 flex-1 rounded-[1px] transition-colors duration-500" style={{ background: bucketCovered ? (loan.status === 'overdue' && i === installmentsCovered - 1 ? '#FB7185' : '#3ED9BE') : 'var(--seg-empty, rgba(148,163,184,0.2))' }} />
                            })}
                          </div>
                          <div className="flex justify-between items-center font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-500">
                            <span>Settled: {installmentsCovered}/{loan.term_months}</span>
                          </div>
                        </>
                      ) : (
                        <span className="text-[12px] font-mono font-bold text-slate-300 dark:text-neutral-700">—</span>
                      )}
                    </div>

                    <div className="text-right flex flex-col items-end justify-center">
                      <span className={`inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.15em] px-3 py-1.5 rounded-lg border ${cfg.text} ${cfg.bg} ${cfg.border} shadow-sm`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
                        {cfg.label}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center py-24 gap-4 px-4 text-center border-t border-slate-100 dark:border-white/[0.04]">
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.08] shadow-inner mb-2">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" className="text-slate-400 dark:text-neutral-500" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/><path d="M8 14h.01"/><path d="M12 14h.01"/><path d="M16 14h.01"/><path d="M8 18h.01"/><path d="M12 18h.01"/><path d="M16 18h.01"/></svg>
            </div>
            <div>
              <p className="text-[16px] font-bold text-slate-900 dark:text-white" style={{ fontFamily: 'var(--font-display)' }}>No Active Ledgers</p>
              <p className="text-[13px] font-medium text-slate-500 dark:text-neutral-400 max-w-sm mx-auto mt-1 leading-relaxed">
                Your facility limit is <Peso />{fmtInt(borrower.credit_limit ?? 0)}. Initiate a request to provision capital.
              </p>
            </div>
            <Link href="/apply" className="mt-4 inline-flex items-center gap-2 px-8 py-3.5 rounded-xl text-[14px] font-black uppercase tracking-wide text-slate-900 bg-[var(--money-green)] dark:bg-[#3ED9BE] hover:brightness-110 active:scale-[0.98] transition-all shadow-[0_8px_20px_rgba(20,107,92,0.2)] dark:shadow-[0_8px_20px_rgba(62,217,190,0.2)]">
              Provision Capital
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}