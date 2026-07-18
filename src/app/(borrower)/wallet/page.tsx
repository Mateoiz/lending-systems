// src/app/(borrower)/wallet/page.tsx
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Fraunces, JetBrains_Mono } from 'next/font/google'
import WalletActions from './WalletActions'

const fraunces = Fraunces({ subsets: ['latin'], weight: ['400', '500', '600', '700'], style: ['normal', 'italic'], variable: '--font-display' })
const mono     = JetBrains_Mono({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-mono' })

const TIERS = [
  { name: 'Starter',  min: 0,      max: 10000,   accent: '#8FA9F5', gradient: 'linear-gradient(135deg, #131722 0%, #1e243b 50%, #121520 100%)', textOnCard: '#f4f5fb' },
  { name: 'Silver',   min: 10000,  max: 30000,   accent: '#C7CDD6', gradient: 'linear-gradient(135deg, #1e2128 0%, #3a3f4d 50%, #181a20 100%)', textOnCard: '#ffffff' },
  { name: 'Gold',     min: 30000,  max: 60000,   accent: '#F3D27A', gradient: 'linear-gradient(135deg, #241b0c 0%, #4a3610 50%, #1a1307 100%)', textOnCard: '#fff8e6' },
  { name: 'Platinum', min: 60000,  max: Infinity,accent: '#3ED9BE', gradient: 'linear-gradient(135deg, #041815 0%, #0a3830 50%, #03100e 100%)', textOnCard: '#eafffb' },
] as const

function getTier(limit: number) {
  const idx = TIERS.findIndex(t => limit >= t.min && limit < t.max)
  return idx === -1 ? TIERS[TIERS.length - 1] : TIERS[idx]
}

type TxType = 'loan_disbursement' | 'loan_payment' | 'cash_in' | 'cash_out' | 'transfer_in' | 'transfer_out' | 'adjustment'

interface WalletTx {
  id: string
  type: TxType
  amount: number
  direction: 'credit' | 'debit'
  balance_after: number
  note: string | null
  created_at: string
}

const TX_ICON_CLASSES: Record<TxType, { bg: string; stroke: string }> = {
  loan_disbursement: { bg: 'bg-blue-500/10 dark:bg-blue-400/10',     stroke: 'stroke-blue-500 dark:stroke-blue-400' },
  loan_payment:      { bg: 'bg-emerald-500/10 dark:bg-emerald-400/10',stroke: 'stroke-emerald-600 dark:stroke-emerald-400' },
  cash_in:           { bg: 'bg-emerald-500/10 dark:bg-emerald-400/10',stroke: 'stroke-emerald-600 dark:stroke-emerald-400' },
  cash_out:          { bg: 'bg-rose-500/10 dark:bg-rose-400/10',      stroke: 'stroke-rose-500 dark:stroke-rose-400' },
  transfer_in:       { bg: 'bg-violet-500/10 dark:bg-violet-400/10',  stroke: 'stroke-violet-500 dark:stroke-violet-400' },
  transfer_out:      { bg: 'bg-amber-500/10 dark:bg-amber-400/10',    stroke: 'stroke-amber-600 dark:stroke-amber-400' },
  adjustment:        { bg: 'bg-slate-500/10 dark:bg-slate-400/10',    stroke: 'stroke-slate-500 dark:stroke-slate-400' },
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
    <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 border ${c.bg} ${c.stroke.replace('stroke-', 'border-').replace('500', '500/20').replace('400', '400/20')}`}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={c.stroke}>
        {paths[type]}
      </svg>
    </div>
  )
}

const TX_LABELS: Record<TxType, string> = {
  loan_disbursement: 'Capital Disbursed',
  loan_payment:      'Facility Payment',
  cash_in:           'Account Deposit',
  cash_out:          'Withdrawal',
  transfer_in:       'Transfer Received',
  transfer_out:      'Transfer Sent',
  adjustment:        'Ledger Adjustment',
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
  label: string; value: string; iconClass: string; bgClass: string; borderClass: string; iconNode: React.ReactNode
}) {
  return (
    <div className={`relative overflow-hidden rounded-2xl px-6 py-5 flex flex-col justify-between border shadow-sm backdrop-blur-sm transition-all duration-300 flex-1 ${bgClass} ${borderClass} group`}>
      <div className="absolute inset-0 opacity-[0.03] dark:opacity-[0.05] pointer-events-none" style={{ backgroundImage: 'linear-gradient(currentColor 1px,transparent 1px),linear-gradient(90deg,currentColor 1px,transparent 1px)', backgroundSize: '16px 16px' }} />
      <div className="flex items-start justify-between relative z-10 mb-4">
        <div className={`w-10 h-10 rounded-[10px] flex items-center justify-center flex-shrink-0 transition-transform duration-300 group-hover:scale-110 ${iconClass}`}>
          {iconNode}
        </div>
      </div>
      <div className="relative z-10">
        <p className="font-mono text-2xl sm:text-3xl font-bold tabular-nums tracking-tight text-slate-900 dark:text-white mb-1" style={{ fontFamily: 'var(--font-mono)' }}>
          {value}
        </p>
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 dark:text-neutral-500 font-mono">
          {label}
        </p>
      </div>
    </div>
  )
}

// ── Transaction row ───────────────────────────────────────────────────────
function TxRow({ tx, isLast }: { tx: WalletTx; isLast: boolean }) {
  return (
    <div className={`flex items-center gap-4 px-6 sm:px-8 py-5 transition-colors hover:bg-slate-50/80 dark:hover:bg-white/[0.02] group ${!isLast ? 'border-b border-slate-100 dark:border-white/[0.04]' : ''}`}>
      <TxIcon type={tx.type} />
      <div className="flex-1 min-w-0">
        <p className="text-[14px] font-bold tracking-wide text-slate-900 dark:text-white truncate">
          {TX_LABELS[tx.type]}
        </p>
        {tx.note && (
          <p className="text-[12px] mt-0.5 truncate text-slate-500 dark:text-neutral-400 font-medium">
            {tx.note}
          </p>
        )}
      </div>
      <div className="text-right flex-shrink-0">
        <p className={`font-mono text-[15px] font-bold tabular-nums tracking-tight ${tx.direction === 'credit' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-white'}`}>
          {tx.direction === 'credit' ? '+' : '−'}₱{Number(tx.amount).toLocaleString('en-PH', { minimumFractionDigits: 2 })}
        </p>
        <div className="flex items-center justify-end gap-2 mt-1">
          <p className="font-mono text-[11px] font-semibold text-slate-400 dark:text-neutral-500">
            {formatRelative(tx.created_at)}
          </p>
          <span className="font-mono text-[10px] font-bold text-slate-300 dark:text-neutral-600 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/5">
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
    const { data: created, error: createError } = await supabase
      .from('borrower_wallets')
      .insert({ borrower_id: borrower.id, balance: 0 })
      .select('id, balance, updated_at')
      .single()

    if (createError || !created) {
      const { data: refetched } = await supabase.from('borrower_wallets').select('id, balance, updated_at').eq('borrower_id', borrower.id).single()
      wallet = refetched
    } else {
      wallet = created
    }
    if (!wallet) redirect('/error')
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
    // Expanded max-w-6xl immediately fixes the squished layout constraints
    <div className={`${fraunces.variable} ${mono.variable} max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 pb-24`}>

      {/* ── Header ── */}
      <div className="mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#146B5C] dark:text-[#3ED9BE] mb-2 font-mono">
            Digital Capital
          </p>
          <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-slate-900 dark:text-white italic" style={{ fontFamily: 'var(--font-display)' }}>
            Your Wallet
          </h1>
        </div>
        <Link href="/home" className="inline-flex items-center gap-2 text-[13px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white transition-colors group">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="transition-transform group-hover:-translate-x-1"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
          Return Home
        </Link>
      </div>

      {/* ── Top Section: Wallet Card + Stats ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 mb-12">

        {/* Left: Tier-tinted physical wallet card */}
        <div className="lg:col-span-7 xl:col-span-7 relative overflow-hidden rounded-[2rem] shadow-[0_20px_50px_-12px_rgba(0,0,0,0.4)] border border-white/10 flex flex-col justify-between p-8 sm:p-10 transition-transform duration-500 hover:scale-[1.01]"
             style={{ background: tier.gradient, color: tier.textOnCard, aspectRatio: '1.586 / 1' }}>
          
          <div className="absolute inset-0 opacity-[0.16] mix-blend-overlay pointer-events-none" style={{ background: `conic-gradient(from 200deg at 80% 15%, ${tier.accent}, transparent 35%, ${tier.accent} 55%, transparent 80%, ${tier.accent})` }} />
          <div className="absolute inset-0 opacity-[0.06] pointer-events-none mix-blend-overlay" style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%27120%27 height=%27120%27%3E%3Cfilter id=%27n%27%3E%3CfeTurbulence type=%27fractalNoise%27 baseFrequency=%270.9%27 numOctaves=%272%27/%3E%3C/filter%3E%3Crect width=%27100%25%27 height=%27100%25%27 filter=%27url(%23n)%27/%3E%3C/svg%3E")' }} />
          <div className="absolute -top-16 -right-16 w-80 h-80 rounded-full blur-[80px] opacity-30 pointer-events-none" style={{ background: tier.accent }} />
          
          <div className="relative z-10 flex items-start justify-between">
            <div>
              {/* EMV Chip graphic */}
              <svg width="42" height="32" viewBox="0 0 42 32" fill="none" className="opacity-60 mb-6 drop-shadow-md">
                <rect x="1" y="1" width="40" height="30" rx="6" stroke="currentColor" strokeWidth="1.5" />
                <path d="M1 12h12M1 20h12M29 12h12M29 20h12M13 1v30M29 1v30M13 16h16" stroke="currentColor" strokeWidth="1.5" />
              </svg>
              <span className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.25em] px-3 py-1.5 rounded-md backdrop-blur-md shadow-sm font-mono" style={{ backgroundColor: `${tier.accent}15`, color: tier.accent, border: `1px solid ${tier.accent}40` }}>
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: tier.accent }} />
                {tier.name} Account
              </span>
            </div>
            <span className="text-[12px] font-bold uppercase tracking-[0.25em] font-mono opacity-80" style={{ color: tier.accent }}>
              Lend It Be
            </span>
          </div>

          <div className="relative z-10 mt-auto">
            <p className="text-[11px] font-bold uppercase tracking-[0.25em] mb-2 opacity-60 font-mono" style={{ color: tier.accent }}>
              Current Liquidity
            </p>
            <p className="font-mono text-5xl sm:text-6xl font-black tracking-tighter tabular-nums drop-shadow-lg" style={{ fontFamily: 'var(--font-mono)' }}>
              ₱{Number(balance).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            
            <div className="flex items-center justify-between mt-8 pt-5" style={{ borderTop: `1px solid ${tier.accent}30` }}>
              <p className="font-mono text-[14px] font-semibold tracking-[0.25em] opacity-70">
                •••• •••• •••• {last4}
              </p>
              <p className="font-mono text-[12px] font-bold tracking-widest opacity-60">
                {borrower.first_name.toUpperCase()} {borrower.last_name.toUpperCase()}
              </p>
            </div>
          </div>
        </div>

        {/* Right: Flex-stacked Stat Cards */}
        <div className="lg:col-span-5 xl:col-span-5 flex flex-col gap-4 sm:gap-5 justify-between">
          <StatCard
            label="Total Capital In"
            value={`₱${totalIn.toLocaleString('en-PH', { minimumFractionDigits: 2 })}`}
            bgClass="bg-emerald-500/[0.04] dark:bg-[#121f19]"
            borderClass="border-emerald-500/20 dark:border-[#3ED9BE]/20"
            iconClass="bg-emerald-500/10 dark:bg-[#3ED9BE]/10"
            iconNode={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="stroke-emerald-600 dark:stroke-[#3ED9BE]"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>}
          />
          <StatCard
            label="Total Disbursed"
            value={`₱${totalOut.toLocaleString('en-PH', { minimumFractionDigits: 2 })}`}
            bgClass="bg-rose-500/[0.04] dark:bg-[#1f1214]"
            borderClass="border-rose-500/20 dark:border-[#FB7185]/20"
            iconClass="bg-rose-500/10 dark:bg-[#FB7185]/10"
            iconNode={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="stroke-rose-600 dark:stroke-[#FB7185]"><polyline points="23 18 13.5 8.5 8.5 13.5 1 6"/><polyline points="17 18 23 18 23 12"/></svg>}
          />
          <StatCard
            label="Ledger Entries"
            value={txCount.toString()}
            bgClass="bg-violet-500/[0.04] dark:bg-[#14121f]"
            borderClass="border-violet-500/20 dark:border-[#a78bfa]/20"
            iconClass="bg-violet-500/10 dark:bg-[#a78bfa]/10"
            iconNode={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="stroke-violet-600 dark:stroke-[#a78bfa]"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg>}
          />
        </div>
      </div>

      {/* ── Quick actions ── */}
      <div className="mb-14">
        <WalletActions
          walletId={wallet?.id ?? null}
          balance={balance}
          activeLoans={activeLoans ?? []}
          borrowerId={borrower.id}
          tier={tier}
        />
      </div>

      {/* ── Transaction history ── */}
      <div className="rounded-[24px] overflow-hidden bg-white/60 dark:bg-[#12151f]/80 backdrop-blur-md border border-slate-200/80 dark:border-white/[0.08] shadow-sm">
        {/* Tear-off receipt perforation */}
        <div aria-hidden="true" className="h-4 w-full relative" style={{ backgroundImage: 'radial-gradient(circle 5px at 16px 8px, var(--page-bg, #F4F0E6) 5px, transparent 5.5px)', backgroundSize: '32px 16px', backgroundRepeat: 'repeat-x' }}>
          <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-slate-300 dark:border-white/20 opacity-40 -z-10" />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between px-6 sm:px-8 py-5 border-b border-dashed border-slate-200 dark:border-white/[0.1]">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight" style={{ fontFamily: 'var(--font-display)' }}>
            Transaction History
          </h2>
          {txCount > 0 && (
            <span className="text-[12px] font-bold uppercase tracking-widest text-slate-400 dark:text-neutral-500 font-mono mt-1 sm:mt-0">
              {txCount} Record{txCount !== 1 ? 's' : ''}
            </span>
          )}
        </div>

        {transactions.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 gap-4 text-center px-4">
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center mb-2 bg-slate-100 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08] shadow-inner">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="stroke-slate-400 dark:stroke-white/30">
                <path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/>
              </svg>
            </div>
            <p className="text-lg font-semibold text-slate-800 dark:text-neutral-300">No Ledger Activity</p>
            <p className="text-[14px] text-slate-500 dark:text-neutral-500 max-w-sm">
              Provision funds to populate your transaction ledger.
            </p>
            <Link
              href="/apply"
              className="mt-4 inline-flex items-center gap-2 px-6 py-3 rounded-xl text-[13px] font-bold uppercase tracking-wider text-slate-900 bg-[var(--money-green)] dark:bg-[#3ED9BE] hover:brightness-110 active:scale-[0.98] transition-all shadow-md"
            >
              Request Capital
            </Link>
          </div>
        ) : (
          <div className="pb-2">
            {Object.entries(grouped).map(([date, txs], groupIdx) => (
              <div key={date}>
                {/* Date separator */}
                <div className="px-6 sm:px-8 py-3.5 flex items-center gap-4 bg-slate-50/50 dark:bg-white/[0.01] border-b border-slate-100 dark:border-white/[0.04]">
                  <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 dark:text-neutral-500 font-mono">
                    {date}
                  </span>
                </div>

                {txs.map((tx, i) => (
                  <TxRow key={tx.id} tx={tx} isLast={i === txs.length - 1 && groupIdx === Object.keys(grouped).length - 1} />
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}