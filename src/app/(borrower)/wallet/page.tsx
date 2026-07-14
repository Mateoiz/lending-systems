import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Fraunces, JetBrains_Mono } from 'next/font/google'
import WalletActions from './WalletActions'

const fraunces = Fraunces({ subsets: ['latin'], weight: ['500', '600'], variable: '--font-display' })
const mono     = JetBrains_Mono({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-mono' })

const TIERS = [
  { name: 'Starter',  min: 0,     max: 10000,  accent: '#8FA9F5', gradient: 'linear-gradient(135deg, #1c1f2e 0%, #2b2f45 45%, #1a1d2b 100%)', textOnCard: '#f4f5fb' },
  { name: 'Silver',   min: 10000, max: 30000,  accent: '#E4E7EC', gradient: 'linear-gradient(135deg, #3a3f4b 0%, #6b7280 45%, #33363f 100%)', textOnCard: '#ffffff' },
  { name: 'Gold',     min: 30000, max: 60000,  accent: '#F3D27A', gradient: 'linear-gradient(135deg, #2e2410 0%, #6b4f14 45%, #241b0a 100%)', textOnCard: '#fff8e6' },
  { name: 'Platinum', min: 60000, max: 100000, accent: '#3ED9BE', gradient: 'linear-gradient(135deg, #061f1c 0%, #0d3d36 45%, #04120f 100%)', textOnCard: '#eafffb' },
] as const

function getTier(limit: number) {
  const idx = TIERS.findIndex(t => limit >= t.min && limit < t.max)
  return idx === -1 ? TIERS[TIERS.length - 1] : TIERS[idx]
}

type TxType =
  | 'loan_disbursement'
  | 'loan_payment'
  | 'cash_in'
  | 'cash_out'
  | 'transfer_in'
  | 'transfer_out'
  | 'adjustment'

interface WalletTx {
  id: string
  type: TxType
  amount: number
  direction: 'credit' | 'debit'
  balance_after: number
  note: string | null
  created_at: string
}

// ── Tailwind class maps — no inline style needed, works with dark: ──────────
const TX_ICON_CLASSES: Record<TxType, { bg: string; stroke: string }> = {
  loan_disbursement: { bg: 'bg-blue-500/10   dark:bg-blue-400/10',   stroke: 'stroke-blue-400'   },
  loan_payment:      { bg: 'bg-emerald-500/10 dark:bg-emerald-400/10',stroke: 'stroke-emerald-400' },
  cash_in:           { bg: 'bg-emerald-500/10 dark:bg-emerald-400/10',stroke: 'stroke-emerald-400' },
  cash_out:          { bg: 'bg-red-500/10     dark:bg-red-400/10',    stroke: 'stroke-red-400'    },
  transfer_in:       { bg: 'bg-violet-500/10  dark:bg-violet-400/10', stroke: 'stroke-violet-400' },
  transfer_out:      { bg: 'bg-orange-500/10  dark:bg-orange-400/10', stroke: 'stroke-orange-400' },
  adjustment:        { bg: 'bg-slate-500/10   dark:bg-slate-400/10',  stroke: 'stroke-slate-400'  },
}

function TxIcon({ type }: { type: TxType }) {
  const paths: Record<TxType, React.ReactNode> = {
    loan_disbursement: <><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></>,
    loan_payment:      <><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></>,
    cash_in:           <><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></>,
    cash_out:          <><polyline points="23 18 13.5 8.5 8.5 13.5 1 6"/><polyline points="17 18 23 18 23 12"/></>,
    transfer_in:       <><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></>,
    transfer_out:      <><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></>,
    adjustment:        <><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></>,
  }
  const c = TX_ICON_CLASSES[type]
  return (
    <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${c.bg}`}>
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
        className={c.stroke}>
        {paths[type]}
      </svg>
    </div>
  )
}

const TX_LABELS: Record<TxType, string> = {
  loan_disbursement: 'Loan disbursed',
  loan_payment:      'Loan payment',
  cash_in:           'Cash in',
  cash_out:          'Withdrawal',
  transfer_in:       'Transfer received',
  transfer_out:      'Transfer sent',
  adjustment:        'Account adjustment',
}

function formatRelative(iso: string) {
  const diff = Date.now() - new Date(iso).getTime()
  const mins  = Math.floor(diff / 60000)
  const hours = Math.floor(diff / 3600000)
  const days  = Math.floor(diff / 86400000)
  if (mins < 1)   return 'Just now'
  if (mins < 60)  return `${mins}m ago`
  if (hours < 24) return `${hours}h ago`
  if (days < 7)   return `${days}d ago`
  return new Date(iso).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })
}

// ── Stat card ──────────────────────────────────────────────────────────────
function StatCard({ label, value, iconClass, bgClass, borderClass, iconNode }: {
  label: string; value: string
  iconClass: string; bgClass: string; borderClass: string
  iconNode: React.ReactNode
}) {
  return (
    <div className={`rounded-xl px-5 py-4 flex items-center justify-between border ${bgClass} ${borderClass}`}>
      <div>
        <p className="text-[11px] uppercase tracking-wider mb-1 text-slate-500 dark:text-neutral-500">
          {label}
        </p>
        <p className="font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-white"
           style={{ fontFamily: 'var(--font-mono)' }}>
          {value}
        </p>
      </div>
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${iconClass}`}>
        {iconNode}
      </div>
    </div>
  )
}

// ── Transaction row — pure CSS hover via group/hover: ─────────────────────
function TxRow({ tx, isLast }: { tx: WalletTx; isLast: boolean }) {
  return (
    <div
      className={`flex items-center gap-4 px-7 py-4 transition-colors
        hover:bg-black/[0.03] dark:hover:bg-white/[0.025]
        ${!isLast ? 'border-b border-black/[0.04] dark:border-white/[0.03]' : ''}`}
    >
      <TxIcon type={tx.type} />

      <div className="flex-1 min-w-0">
        <p className="text-[14px] font-semibold text-slate-900 dark:text-white truncate">
          {TX_LABELS[tx.type]}
        </p>
        {tx.note && (
          <p className="text-[12px] mt-0.5 truncate text-slate-500 dark:text-neutral-500">
            {tx.note}
          </p>
        )}
      </div>

      <div className="text-right flex-shrink-0">
        <p
          className={`font-mono text-[15px] font-semibold tabular-nums ${
            tx.direction === 'credit'
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-red-500 dark:text-red-400'
          }`}
          style={{ fontFamily: 'var(--font-mono)' }}
        >
          {tx.direction === 'credit' ? '+' : '−'}₱{Number(tx.amount).toLocaleString('en-PH', { minimumFractionDigits: 2 })}
        </p>
        <div className="flex items-center justify-end gap-2 mt-0.5">
          <p className="font-mono text-[11px] text-slate-400 dark:text-neutral-600"
             style={{ fontFamily: 'var(--font-mono)' }}>
            {formatRelative(tx.created_at)}
          </p>
          <span className="font-mono text-[10px] text-slate-300 dark:text-neutral-700"
                style={{ fontFamily: 'var(--font-mono)' }}>
            bal ₱{Number(tx.balance_after).toLocaleString('en-PH', { minimumFractionDigits: 2 })}
          </span>
        </div>
      </div>
    </div>
  )
}

// ── Page ───────────────────────────────────────────────────────────────────
export default async function WalletPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: borrower } = await supabase
    .from('borrowers')
    .select('id, first_name, last_name, credit_limit, card_number')
    .eq('profile_id', user.id)
    .single()
  if (!borrower) redirect('/register')

  let { data: wallet } = await supabase
    .from('borrower_wallets')
    .select('id, balance, updated_at')
    .eq('borrower_id', borrower.id)
    .single()

  if (!wallet) {
    const { data: created } = await supabase
      .from('borrower_wallets')
      .insert({ borrower_id: borrower.id, balance: 0 })
      .select('id, balance, updated_at')
      .single()
    wallet = created
  }

  const balance = wallet?.balance ?? 0

  const { data: rawTx } = await supabase
    .from('wallet_transactions')
    .select('id, type, amount, direction, balance_after, note, created_at')
    .eq('wallet_id', wallet?.id ?? '')
    .order('created_at', { ascending: false })
    .limit(30)

  const transactions: WalletTx[] = (rawTx ?? []) as WalletTx[]

  const { data: activeLoans } = await supabase
    .from('loans')
    .select('id, principal_amount, monthly_amortization, due_date, status')
    .eq('borrower_id', borrower.id)
    .in('status', ['active', 'overdue'])
    .order('due_date', { ascending: true })

  const creditLimit = borrower.credit_limit ?? 0
  const tier = getTier(creditLimit)
  const last4 = borrower.card_number ? borrower.card_number.slice(-4) : '----'

  const totalIn  = transactions.filter(t => t.direction === 'credit').reduce((s, t) => s + Number(t.amount), 0)
  const totalOut = transactions.filter(t => t.direction === 'debit').reduce((s, t) => s + Number(t.amount), 0)
  const txCount  = transactions.length

  const grouped = transactions.reduce<Record<string, WalletTx[]>>((acc, tx) => {
    const date = new Date(tx.created_at).toLocaleDateString('en-PH', { month: 'long', day: 'numeric', year: 'numeric' })
    if (!acc[date]) acc[date] = []
    acc[date].push(tx)
    return acc
  }, {})

  return (
    <div className={`${fraunces.variable} ${mono.variable} max-w-5xl mx-auto pb-12`}>

      {/* ── Header ── */}
      <div className="mb-6 flex items-end justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#146B5C] dark:text-[#3ED9BE] mb-1.5">
            Lend IT Be
          </p>
          <h1
            className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            My Wallet
          </h1>
        </div>
        <Link
          href="/home"
          className="text-[13px] font-semibold text-slate-500 dark:text-neutral-400 hover:text-slate-700 dark:hover:text-neutral-200 transition-colors"
        >
          ← Back home
        </Link>
      </div>

      {/* ── Wallet card + stats row ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-6">

        {/* Tier-tinted wallet card (always dark — it's a physical card metaphor) */}
        <div
          className="lg:col-span-2 rounded-2xl p-8 relative overflow-hidden shadow-xl"
          style={{ background: tier.gradient, color: tier.textOnCard, minHeight: 220 }}
        >
          <div
            className="absolute inset-0 opacity-[0.16] mix-blend-overlay pointer-events-none"
            style={{ background: `conic-gradient(from 200deg at 80% 15%, ${tier.accent}, transparent 35%, ${tier.accent} 55%, transparent 80%, ${tier.accent})` }}
          />
          <div
            className="absolute inset-0 opacity-[0.06] pointer-events-none mix-blend-overlay"
            style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%27120%27 height=%27120%27%3E%3Cfilter id=%27n%27%3E%3CfeTurbulence type=%27fractalNoise%27 baseFrequency=%270.9%27 numOctaves=%272%27/%3E%3C/filter%3E%3Crect width=%27100%25%27 height=%27100%25%27 filter=%27url(%23n)%27/%3E%3C/svg%3E")' }}
          />
          <div
            className="absolute -top-16 -right-16 w-64 h-64 rounded-full blur-[70px] opacity-30 pointer-events-none"
            style={{ background: tier.accent }}
          />
          <div className="relative flex flex-col h-full justify-between">
            <div className="flex items-start justify-between mb-8">
              <div className="flex items-center gap-2">
                <div
                  className="w-8 h-7 rounded-md flex items-center justify-center"
                  style={{ background: `${tier.accent}33`, border: `1px solid ${tier.accent}66` }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={tier.accent} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/>
                  </svg>
                </div>
                <span
                  className="text-[11px] font-bold uppercase tracking-[0.2em] px-2.5 py-1 rounded-full"
                  style={{ backgroundColor: `${tier.accent}22`, color: tier.accent, border: `1px solid ${tier.accent}55` }}
                >
                  {tier.name} Wallet
                </span>
              </div>
              <span className="text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: tier.accent }}>
                Lend IT Be
              </span>
            </div>

            <div className="mb-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] mb-2 opacity-70" style={{ color: tier.accent }}>
                Available Balance
              </p>
              <p className="font-mono text-5xl sm:text-6xl font-semibold tracking-tight tabular-nums"
                 style={{ fontFamily: 'var(--font-mono)' }}>
                ₱{Number(balance).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>

            <div className="flex items-center justify-between"
                 style={{ borderTop: `1px solid ${tier.accent}22`, paddingTop: '1.25rem' }}>
              <p className="font-mono text-[13px] tracking-[0.25em] opacity-60">
                •••• •••• •••• {last4}
              </p>
              <p className="font-mono text-[11px] tracking-widest opacity-50">
                {borrower.first_name.toUpperCase()} {borrower.last_name.toUpperCase()}
              </p>
            </div>
          </div>
        </div>

        {/* Stat cards — fully theme-aware */}
        <div className="flex flex-col gap-3">
          <StatCard
            label="Total In"
            value={`₱${totalIn.toLocaleString('en-PH', { minimumFractionDigits: 2 })}`}
            bgClass="bg-emerald-500/[0.07] dark:bg-emerald-400/[0.07]"
            borderClass="border-emerald-500/15 dark:border-emerald-400/15"
            iconClass="bg-emerald-500/10 dark:bg-emerald-400/10"
            iconNode={
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="stroke-emerald-600 dark:stroke-emerald-400">
                <polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>
              </svg>
            }
          />
          <StatCard
            label="Total Out"
            value={`₱${totalOut.toLocaleString('en-PH', { minimumFractionDigits: 2 })}`}
            bgClass="bg-red-500/[0.06] dark:bg-red-400/[0.06]"
            borderClass="border-red-500/12 dark:border-red-400/12"
            iconClass="bg-red-500/10 dark:bg-red-400/10"
            iconNode={
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="stroke-red-500 dark:stroke-red-400">
                <polyline points="23 18 13.5 8.5 8.5 13.5 1 6"/><polyline points="17 18 23 18 23 12"/>
              </svg>
            }
          />
          <StatCard
            label="Transactions"
            value={txCount.toString()}
            bgClass="bg-violet-500/[0.07] dark:bg-violet-400/[0.07]"
            borderClass="border-violet-500/12 dark:border-violet-400/12"
            iconClass="bg-violet-500/10 dark:bg-violet-400/10"
            iconNode={
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="stroke-violet-500 dark:stroke-violet-400">
                <rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>
              </svg>
            }
          />
        </div>
      </div>

      {/* ── Quick actions ── */}
      <WalletActions
        walletId={wallet?.id ?? null}
        balance={balance}
        activeLoans={activeLoans ?? []}
        borrowerId={borrower.id}
        tier={tier}
      />

      {/* ── Transaction history ── */}
      <div className="rounded-2xl overflow-hidden bg-white dark:bg-white/[0.02] border border-slate-200/80 dark:border-white/[0.06] shadow-sm">
        {/* Receipt serration */}
        <div
          className="h-3 w-full bg-slate-50 dark:bg-black/20"
          style={{
            backgroundImage: 'radial-gradient(circle at 10px 0, transparent 9px, var(--receipt-bg, #f8fafc) 9px)',
            backgroundSize: '20px 12px',
            backgroundRepeat: 'repeat-x',
          }}
        />

        <div className="flex items-center justify-between px-7 py-5 border-b border-dashed border-slate-200 dark:border-white/[0.07]">
          <h2 className="text-[15px] font-bold text-slate-900 dark:text-white tracking-tight">
            Transaction History
          </h2>
          {txCount > 0 && (
            <span className="text-[12px] font-mono text-slate-400 dark:text-neutral-600"
                  style={{ fontFamily: 'var(--font-mono)' }}>
              {txCount} entries
            </span>
          )}
        </div>

        {transactions.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3 text-center px-4">
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-2 bg-slate-100 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08]">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
                   className="stroke-slate-400 dark:stroke-white/25">
                <path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/>
              </svg>
            </div>
            <p className="text-[15px] font-semibold text-slate-600 dark:text-neutral-400">No transactions yet</p>
            <p className="text-[13px] text-slate-400 dark:text-neutral-600">
              Request a loan and receive funds directly to this wallet.
            </p>
            <Link
              href="/apply"
              className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-[13px] font-bold
                         text-blue-600 dark:text-blue-400
                         bg-blue-500/10 dark:bg-blue-400/10
                         border border-blue-500/20 dark:border-blue-400/20
                         transition-all hover:bg-blue-500/15"
            >
              Request a loan →
            </Link>
          </div>
        ) : (
          <div>
            {Object.entries(grouped).map(([date, txs]) => (
              <div key={date}>
                {/* Date separator */}
                <div className="px-7 py-2.5 flex items-center gap-3 border-b border-slate-100 dark:border-white/[0.04]">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-neutral-600">
                    {date}
                  </span>
                  <div className="flex-1 h-px bg-slate-100 dark:bg-white/[0.04]" />
                </div>

                {/* No event handlers — pure Tailwind hover */}
                {txs.map((tx, i) => (
                  <TxRow key={tx.id} tx={tx} isLast={i === txs.length - 1} />
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}