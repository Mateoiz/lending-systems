// src/app/portal/page.tsx
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Fraunces, JetBrains_Mono } from 'next/font/google'

const fraunces = Fraunces({ subsets: ['latin'], weight: ['500', '600'], variable: '--font-display' })
const mono = JetBrains_Mono({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-mono' })

export default async function PortalPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: borrower } = await supabase
    .from('borrowers')
    .select('id, first_name, credit_limit, kyc_verified')
    .eq('profile_id', user.id)
    .single()

  if (!borrower) redirect('/register')

  // Loans still open against the credit line
  const { data: openLoans } = await supabase
    .from('loans')
    .select('id, principal_amount, monthly_amortization, status, due_date, disbursed_at')
    .eq('borrower_id', borrower.id)
    .not('status', 'in', '("paid","rejected","cancelled")')
    .order('due_date', { ascending: true })

  // Recent activity across all loans (any status), for the transaction list
  const { data: recentLoans } = await supabase
    .from('loans')
    .select('id, principal_amount, status, created_at')
    .eq('borrower_id', borrower.id)
    .order('created_at', { ascending: false })
    .limit(6)

  const creditLimit = borrower.credit_limit ?? 0
  const outstanding = openLoans?.reduce((sum, l) => sum + (l.principal_amount || 0), 0) ?? 0
  const available = Math.max(0, creditLimit - outstanding)
  const utilizationPct = creditLimit > 0
    ? Math.min(100, Math.round((outstanding / creditLimit) * 100))
    : 0

  const nextDue = openLoans?.find(l => l.due_date)

  const daysUntilDue = nextDue?.due_date
    ? Math.ceil((new Date(nextDue.due_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : null

  const statusDot: Record<string, string> = {
    active: 'bg-[#146B5C]',
    paid: 'bg-[#3B5FCB]',
    pending: 'bg-[#C9A227]',
    overdue: 'bg-[#A23B2E]',
    rejected: 'bg-slate-400',
  }
  const statusLabel: Record<string, string> = {
    active: 'text-[#146B5C] dark:text-[#3ED9BE]',
    paid: 'text-[#3B5FCB] dark:text-[#8FA9F5]',
    pending: 'text-[#8A6A0F] dark:text-[#E0BE5A]',
    overdue: 'text-[#A23B2E] dark:text-[#F0897A]',
    rejected: 'text-slate-400',
  }

  return (
    <div className={`${fraunces.variable} ${mono.variable} p-4 max-w-3xl mx-auto xl:px-0`}>
      {/* Greeting */}
      <div className="mb-8">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#146B5C] dark:text-[#3ED9BE] mb-1.5">
          Your Credit Line
        </p>
        <h1
          className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Hi {borrower.first_name}
        </h1>
      </div>

      {/* Hero: Available to borrow */}
      <div
        className="rounded-2xl p-8 text-white relative overflow-hidden elevate-hero grain mb-6"
        style={{ background: 'linear-gradient(155deg, var(--ledger-ink-raised) 0%, var(--ledger-ink) 55%, #0a0f18 100%)' }}
      >
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage: 'repeating-linear-gradient(0deg, #fff 0, #fff 1px, transparent 1px, transparent 28px)',
          }}
        />
        <div className="relative">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#3ED9BE] mb-3">
            Available to Borrow
          </p>
          <p
            className="font-mono text-5xl sm:text-6xl font-semibold tracking-tight tabular-nums"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            ₱{available.toLocaleString('en-PH')}
          </p>

          {/* Utilization bar */}
          <div className="mt-6">
            <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#3ED9BE] transition-all"
                style={{ width: `${utilizationPct}%` }}
              />
            </div>
            <div className="flex justify-between mt-2 text-[11px] font-medium text-neutral-400">
              <span>₱{outstanding.toLocaleString('en-PH')} in use</span>
              <span>₱{creditLimit.toLocaleString('en-PH')} limit</span>
            </div>
          </div>

          <div className="mt-6 pt-6 border-t border-white/10 flex items-center gap-3">
            <Link
              href="/portal/apply"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-[14px] font-extrabold text-[#0a0f18] bg-[#3ED9BE] hover:brightness-105 transition-all"
            >
              Request a loan →
            </Link>
            {available === 0 && (
              <span className="text-[12px] text-neutral-400">
                Pay down an active loan to free up room
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Next payment / status strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-6">
        <div
          className={`rounded-2xl p-6 border elevate-md ${
            daysUntilDue !== null && daysUntilDue <= 3
              ? 'border-[var(--brick-red)]/25'
              : 'border-slate-200/70 dark:border-white/[0.06] bg-[var(--surface)]'
          }`}
          style={
            daysUntilDue !== null && daysUntilDue <= 3
              ? {
                  background: 'linear-gradient(155deg, var(--brick-red-glow), transparent 60%), var(--surface)',
                  boxShadow: 'var(--shadow-md), 0 0 24px var(--brick-red-glow)',
                }
              : undefined
          }
        >
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-500 dark:text-neutral-500 mb-3">
            Next Payment Due
          </p>
          {nextDue ? (
            <>
              <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
                ₱{(nextDue.monthly_amortization ?? 0).toLocaleString('en-PH')}
              </p>
              <p className="text-[13px] text-slate-500 dark:text-neutral-400 mt-1">
                Due {new Date(nextDue.due_date).toLocaleDateString('en-PH', {
                  month: 'long',
                  day: 'numeric',
                  year: 'numeric',
                })}
                {daysUntilDue !== null && (
                  <span className={daysUntilDue <= 3 ? 'text-[#A23B2E] dark:text-[#F0897A] font-semibold' : ''}>
                    {' '}
                    · {daysUntilDue <= 0 ? 'due now' : `${daysUntilDue} day${daysUntilDue === 1 ? '' : 's'} left`}
                  </span>
                )}
              </p>
            </>
          ) : (
            <p className="text-[13px] text-slate-400 dark:text-neutral-600">No payments due right now</p>
          )}
        </div>

        <div className="rounded-2xl p-6 border border-slate-200/70 dark:border-white/[0.06] elevate-md bg-[var(--surface)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-500 dark:text-neutral-500 mb-3">
            Account Standing
          </p>
          <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-white">
            {borrower.kyc_verified ? 'Verified' : 'Pending Verification'}
          </p>
          <p className="text-[13px] text-slate-500 dark:text-neutral-400 mt-1">
            {borrower.kyc_verified
              ? 'Pay on time to raise your limit'
              : 'Some features are limited until verified'}
          </p>
        </div>
      </div>

      {/* Recent activity — statement / receipt styled, matches admin dashboard language */}
      <div className="rounded-2xl bg-white dark:bg-white/[0.02] border border-slate-200 dark:border-white/[0.05] shadow-sm">
        <div
          className="h-3 w-full bg-slate-50 dark:bg-[#030303]"
          style={{
            backgroundImage: 'radial-gradient(circle at 10px 0, transparent 9px, var(--tw-receipt-bg, #fff) 9px)',
            backgroundSize: '20px 20px',
            backgroundRepeat: 'repeat-x',
          }}
        />
        <div className="flex items-center justify-between px-7 py-5 border-b border-dashed border-slate-200 dark:border-white/[0.08]">
          <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-wide">Your Loans</h2>
          <Link
            href="/portal/loans"
            className="text-[13px] font-bold text-[#146B5C] dark:text-[#3ED9BE] hover:opacity-80 flex items-center gap-1.5"
          >
            View full history →
          </Link>
        </div>

        {recentLoans && recentLoans.length > 0 ? (
          <div className="divide-y divide-slate-100 dark:divide-white/[0.04]">
            {recentLoans.map(loan => (
              <div
                key={loan.id}
                className="flex items-center gap-4 px-7 py-4 hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-colors"
              >
                <div className={`w-2 h-2 rounded-full flex-shrink-0 ${statusDot[loan.status] ?? 'bg-slate-300'}`} />
                <div className="flex-1 min-w-0">
                  <p className="text-[14px] font-semibold text-slate-800 dark:text-neutral-200 truncate">
                    Loan request
                  </p>
                  <p className={`text-[11px] font-bold uppercase tracking-wider ${statusLabel[loan.status] ?? 'text-slate-400'}`}>
                    {loan.status}
                  </p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="font-mono text-[15px] font-semibold text-slate-900 dark:text-white tabular-nums">
                    ₱{(loan.principal_amount ?? 0).toLocaleString('en-PH')}
                  </p>
                  <p className="font-mono text-[11px] text-slate-400 dark:text-neutral-500 tabular-nums mt-0.5">
                    {new Date(loan.created_at).toLocaleDateString('en-PH', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-20 gap-3 px-4 text-center">
            <p className="text-[15px] font-semibold text-slate-600 dark:text-neutral-400">No loans yet</p>
            <p className="text-[13px] text-slate-400 dark:text-neutral-600">
              You have ₱{available.toLocaleString('en-PH')} available whenever you need it.
            </p>
            <Link
              href="/portal/apply"
              className="mt-3 inline-flex items-center gap-2 px-6 py-3 rounded-xl text-[14px] font-extrabold text-white bg-[#146B5C] hover:bg-[#0F5548] transition-colors"
            >
              Request your first loan →
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}