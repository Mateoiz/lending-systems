// src/app/(borrower)/apply/ApplyClient.tsx
'use client'

import { useState, useRef, useEffect, useActionState } from 'react'
import { useFormStatus } from 'react-dom'
import { useRouter } from 'next/navigation'
import { submitLoan } from '@/app/actions/loans'
import { Fraunces, JetBrains_Mono } from 'next/font/google'
import { 
  BANKS, EWALLETS, METHOD_LABELS, arrivalTime, 
  colorFor, initialsOf, WalletIcon, MethodBadge, LogoBadge 
} from '@/lib/payment-catalog'

const fraunces = Fraunces({ subsets: ['latin'], weight: ['500', '600'], variable: '--font-display' })
const mono     = JetBrains_Mono({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-mono' })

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

const INTEREST_RATE = 0.03

const TERMS = [
  { months: 3,  label: '3 months',  sub: 'Short-term' },
  { months: 6,  label: '6 months',  sub: 'Standard'   },
  { months: 12, label: '12 months', sub: 'Long-term'  },
] as const

const PURPOSES = [
  'Business capital', 'Medical expenses', 'Education',
  'Home improvement', 'Emergency', 'Personal expenses', 'Other',
]

const inputClass =
  'w-full px-4 py-3 rounded-xl text-[15px] bg-[var(--surface)] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[var(--money-green)]/40 focus:border-[var(--money-green)]/50 transition-all'

function calcAmortization(principal: number, rate: number, n: number) {
  if (principal <= 0 || n <= 0) return 0
  return (principal * rate * Math.pow(1 + rate, n)) / (Math.pow(1 + rate, n) - 1)
}

type Phase = 'idle' | 'processing' | 'success'

export type PayoutMethod = {
  id: string
  method_type: 'bank_transfer' | 'gcash' | 'maya' | 'other_ewallet'
  label: string | null
  bank_name: string | null
  account_name: string
  account_number: string
}

type NewPayoutForm = {
  method_type: string
  label: string
  bank_name: string
  account_name: string
  account_number: string
}

interface Props {
  firstName: string
  creditLimit: number
  available: number
  outstanding: number
  payoutMethods: PayoutMethod[]
}

function SubmitButton({ canApply, amount, accent }: { canApply: boolean; amount: number; accent: string }) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={!canApply || pending}
      className="w-full py-3.5 rounded-xl text-[14px] font-extrabold transition-all hover:brightness-105 active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none"
      style={{ background: accent, color: '#0a0f18' }}
    >
      {pending ? 'Processing…' : `Confirm — ₱${amount.toLocaleString('en-PH')}`}
    </button>
  )
}

export default function ApplyClient({
  firstName     = 'Borrower',
  creditLimit   = 0,
  available     = 0,
  outstanding   = 0,
  payoutMethods = [],
}: Partial<Props>) {
  const router = useRouter()
  const tier = getTier(creditLimit)

  const [state, formAction] = useActionState(submitLoan, null)
  const [amount, setAmount] = useState(Math.min(5000, available))
  const [termIdx, setTermIdx] = useState(1)
  const [purpose, setPurpose] = useState('')
  const [phase, setPhase] = useState<Phase>('idle')
  const formRef = useRef<HTMLFormElement>(null)

  const [selectedPayout, setSelectedPayout] = useState<string>('wallet')
  const [addingNew, setAddingNew] = useState(false)
  const [newMethod, setNewMethod] = useState<NewPayoutForm>({
    method_type: 'gcash', label: '', bank_name: '', account_name: '', account_number: '',
  })

  const selectedTerm  = TERMS[termIdx]
  const monthly       = calcAmortization(amount, INTEREST_RATE, selectedTerm.months)
  const totalRepay    = monthly * selectedTerm.months
  const totalInterest = totalRepay - amount
  const utilAfter     = creditLimit > 0
    ? Math.min(100, Math.round(((outstanding + amount) / creditLimit) * 100))
    : 0

  const payoutReady = selectedPayout !== 'new'
    ? true
    : Boolean(
        newMethod.account_name &&
        newMethod.account_number &&
        (newMethod.method_type !== 'bank_transfer' || newMethod.bank_name)
      )

  const canApply = available > 0 && amount >= 500 && amount <= available && payoutReady

  const selectedPayoutLabel =
    selectedPayout === 'wallet'
      ? 'Lend IT Be Wallet'
      : selectedPayout === 'new'
      ? (newMethod.label || METHOD_LABELS[newMethod.method_type])
      : (payoutMethods.find(m => m.id === selectedPayout)?.label
        ?? METHOD_LABELS[payoutMethods.find(m => m.id === selectedPayout)?.method_type ?? '']
        ?? 'your account')

  useEffect(() => {
    if (amount > available) setAmount(Math.max(0, available))
  }, [available, amount])

  useEffect(() => {
    if (!state) return
    if (state.error) {
      setPhase('idle')
      return
    }
    if (state.success) {
      setPhase('processing')
      const toSuccess  = setTimeout(() => setPhase('success'), 1100)
      const toRedirect = setTimeout(() => router.push('/home'), 2600)
      return () => { clearTimeout(toSuccess); clearTimeout(toRedirect) }
    }
  }, [state, router])

  const pct = Math.max(0, Math.min(100, ((amount - 500) / Math.max(1, available - 500)) * 100))

  return (
    <div className={`${fraunces.variable} ${mono.variable} max-w-5xl mx-auto relative`}>
      <style>{`
        :root {
          --track-fill: #0f172a; 
          --track-bg: #e2e8f0;   
          --thumb-bg: #ffffff;
        }
        @media (prefers-color-scheme: dark) {
          :root {
            --track-fill: #ffffff;
            --track-bg: rgba(255,255,255,0.15);
            --thumb-bg: #0f172a;
          }
        }
        
        .loan-slider {
          -webkit-appearance: none;
          appearance: none;
          height: 6px;
          border-radius: 999px;
          outline: none;
          background: linear-gradient(to right, var(--track-fill) 0%, var(--track-fill) var(--track-pct), var(--track-bg) var(--track-pct), var(--track-bg) 100%);
        }
        .loan-slider::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 24px;
          height: 24px;
          border-radius: 50%;
          background: var(--thumb-bg);
          border: 3px solid var(--track-fill);
          cursor: pointer;
          box-shadow: 0 2px 6px rgba(0,0,0,0.2);
          transition: transform 0.15s ease;
        }
        .loan-slider::-webkit-slider-thumb:hover { transform: scale(1.15); }
        .loan-slider::-moz-range-thumb {
          width: 24px;
          height: 24px;
          border-radius: 50%;
          background: var(--thumb-bg);
          border: 3px solid var(--track-fill);
          cursor: pointer;
          box-shadow: 0 2px 6px rgba(0,0,0,0.2);
          transition: transform 0.15s ease;
        }
        .loan-slider::-moz-range-thumb:hover { transform: scale(1.15); }
      `}</style>

      {phase !== 'idle' && (
        <TransactionOverlay
          phase={phase}
          amount={amount}
          disbursementMethod={selectedPayoutLabel}
          tier={tier}
        />
      )}

      <div className="mb-8">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#146B5C] dark:text-[#3ED9BE] mb-1.5">
          Credit Line
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white" style={{ fontFamily: 'var(--font-display)' }}>
          Request a Loan
        </h1>
        <p className="text-sm text-slate-500 dark:text-neutral-400 mt-1.5">
          Hi {firstName}, you have{' '}
          <span className="font-semibold text-slate-700 dark:text-neutral-200">
            ₱{available.toLocaleString('en-PH')}
          </span>{' '}
          available to borrow.
        </p>
      </div>

      {available <= 0 && (
        <div className="mb-6 rounded-2xl p-5 border border-[#A23B2E]/20 bg-[#A23B2E]/5 flex items-start gap-3">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#A23B2E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0 mt-0.5 dark:stroke-[#F0897A]">
            <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
          <div>
            <p className="text-sm font-bold text-[#A23B2E] dark:text-[#F0897A] mb-0.5">Credit limit fully used</p>
            <p className="text-[13px] text-slate-500 dark:text-neutral-400">
              Pay down your active loans to free up credit before requesting a new one.
            </p>
          </div>
        </div>
      )}

      {state?.error && (
        <div className="mb-6 rounded-2xl p-4 border border-[#A23B2E]/20 bg-[#A23B2E]/5 flex items-center gap-3 text-sm text-[#A23B2E] dark:text-[#F0897A]">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0">
            <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
          {state.error}
        </div>
      )}

      <form ref={formRef} action={formAction}>
        <input type="hidden" name="amount"  value={amount} />
        <input type="hidden" name="term"    value={selectedTerm.months} />
        <input type="hidden" name="purpose" value={purpose} />
        <input type="hidden" name="payoutMethodId" value={selectedPayout} />
        {selectedPayout === 'new' && (
          <input type="hidden" name="newPayout" value={JSON.stringify(newMethod)} />
        )}

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          <div className="lg:col-span-3 flex flex-col gap-5">

            <div className="rounded-2xl p-6 border border-slate-200/70 dark:border-white/[0.06] bg-white dark:bg-white/[0.02] shadow-sm">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-500 dark:text-neutral-500 mb-5">
                01 · Amount to borrow
              </p>

              <div className="flex items-baseline gap-2 mb-5">
                <span className="text-2xl font-semibold text-slate-400 dark:text-neutral-500" style={{ fontFamily: 'var(--font-mono)' }}>
                  ₱
                </span>
                <input
                  type="number"
                  min={500}
                  max={available}
                  step={100}
                  value={amount}
                  disabled={!canApply && available <= 0}
                  onChange={e => setAmount(Math.min(available, Math.max(0, Number(e.target.value))))}
                  className="flex-1 bg-transparent border-none outline-none font-mono text-5xl font-semibold text-slate-900 dark:text-white tabular-nums w-full disabled:opacity-40"
                  style={{ fontFamily: 'var(--font-mono)' }}
                />
              </div>

              <div className="relative mb-3 py-2">
                <input
                  type="range"
                  min={500}
                  max={Math.max(500, available)}
                  step={100}
                  value={amount}
                  disabled={available <= 0}
                  onChange={e => setAmount(Number(e.target.value))}
                  className="loan-slider w-full disabled:opacity-40"
                  style={{ '--track-pct': `${pct}%` } as React.CSSProperties}
                />
              </div>
              <div className="flex justify-between text-[11px] font-mono text-slate-400 dark:text-neutral-600" style={{ fontFamily: 'var(--font-mono)' }}>
                <span>₱500 min</span>
                <span>₱{available.toLocaleString('en-PH')} max</span>
              </div>

              <div className="flex flex-wrap gap-2 mt-4">
                {[0.25, 0.5, 0.75, 1].map(fraction => {
                  const preset = Math.max(500, Math.floor((available * fraction) / 100) * 100)
                  if (preset > available) return null
                  const active = amount === preset
                  return (
                    <button
                      key={fraction}
                      type="button"
                      onClick={() => setAmount(preset)}
                      disabled={available <= 0}
                      className={`px-4 py-2 rounded-xl text-[12px] font-bold transition-all disabled:opacity-40 border-2 ${
                        active 
                          ? 'border-slate-900 dark:border-white bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-md' 
                          : 'border-transparent bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-white/10'
                      }`}
                    >
                      {fraction === 1 ? 'Max' : `${fraction * 100}%`} · ₱{preset.toLocaleString('en-PH')}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="rounded-2xl p-6 border border-slate-200/70 dark:border-white/[0.06] bg-white dark:bg-white/[0.02] shadow-sm">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-500 dark:text-neutral-500 mb-4">
                02 · Repayment term
              </p>
              <div className="grid grid-cols-3 gap-3">
                {TERMS.map((t, i) => {
                  const mo       = calcAmortization(amount, INTEREST_RATE, t.months)
                  const selected = termIdx === i
                  return (
                    <button
                      key={t.months}
                      type="button"
                      onClick={() => setTermIdx(i)}
                      disabled={available <= 0}
                      className={`flex flex-col items-start p-4 rounded-xl transition-all text-left disabled:opacity-40 border-2 ${
                        selected 
                          ? 'border-slate-900 dark:border-white bg-slate-50 dark:bg-white/10 shadow-md' 
                          : 'border-transparent bg-slate-100 dark:bg-white/5 hover:border-slate-300 dark:hover:border-white/20'
                      }`}
                    >
                      <span className={`text-[10px] font-bold uppercase tracking-[0.15em] mb-2 ${
                        selected ? 'text-slate-900 dark:text-white' : 'text-slate-500 dark:text-neutral-500'
                      }`}>
                        {t.sub}
                      </span>
                      <span
                        className={`text-lg font-semibold mb-1 ${selected ? 'text-slate-900 dark:text-white' : 'text-slate-700 dark:text-slate-300'}`}
                        style={{ fontFamily: 'var(--font-display)' }}
                      >
                        {t.label}
                      </span>
                      <span className={`font-mono text-[12px] ${selected ? 'text-slate-600 dark:text-slate-300' : 'text-slate-500 dark:text-neutral-500'}`} style={{ fontFamily: 'var(--font-mono)' }}>
                        ₱{mo.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/mo
                      </span>
                    </button>
                  )
                })}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-neutral-500 mt-3 font-mono" style={{ fontFamily: 'var(--font-mono)' }}>
                Interest: 3% / month · diminishing balance
              </p>
            </div>

            <div className="rounded-2xl p-6 border border-slate-200/70 dark:border-white/[0.06] bg-white dark:bg-white/[0.02] shadow-sm">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-500 dark:text-neutral-500 mb-4">
                03 · Withdraw to
              </p>

              <div className="flex flex-col gap-2.5">
                <PayoutOption
                  active={selectedPayout === 'wallet'}
                  onClick={() => { setSelectedPayout('wallet'); setAddingNew(false) }}
                  icon={<WalletIcon />}
                  iconBg="#146B5C22"
                  iconColor="#146B5C"
                  title="Lend IT Be Wallet"
                  subtitle="Instant · No fees"
                />

                {payoutMethods.map(m => (
                  <PayoutOption
                    key={m.id}
                    active={selectedPayout === m.id}
                    onClick={() => { setSelectedPayout(m.id); setAddingNew(false) }}
                    icon={<MethodBadge type={m.method_type} bankName={m.bank_name} />}
                    title={m.label || (m.bank_name ?? METHOD_LABELS[m.method_type])}
                    subtitle={`${METHOD_LABELS[m.method_type]} · •••• ${m.account_number.slice(-4)} · ${arrivalTime(m.method_type)}`}
                  />
                ))}

                {!addingNew ? (
                  <button
                    type="button"
                    onClick={() => { setAddingNew(true); setSelectedPayout('new') }}
                    className={`flex items-center gap-2.5 p-4 rounded-xl border border-dashed transition-all ${
                      selectedPayout === 'new'
                        ? 'border-slate-900 dark:border-white text-slate-900 dark:text-white bg-slate-50 dark:bg-white/5'
                        : 'border-slate-300 dark:border-white/15 text-slate-500 dark:text-neutral-400 hover:border-slate-400 dark:hover:border-white/30'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full border border-current flex items-center justify-center text-[12px]">+</span>
                    Add a bank or e-wallet
                  </button>
                ) : (
                  <NewPayoutForm newMethod={newMethod} setNewMethod={setNewMethod} onCancel={() => { setAddingNew(false); setSelectedPayout('wallet') }} />
                )}
              </div>

              <p className="text-[11px] text-slate-400 dark:text-neutral-600 mt-4">
                Account name must match your registered name on file for verification.
              </p>
            </div>

            <div className="rounded-2xl p-6 border border-slate-200/70 dark:border-white/[0.06] bg-white dark:bg-white/[0.02] shadow-sm">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-500 dark:text-neutral-500 mb-4">
                04 · Purpose <span className="normal-case font-normal tracking-normal ml-1 text-slate-400 dark:text-neutral-600">(optional)</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {PURPOSES.map(p => {
                  const active = purpose === p
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPurpose(active ? '' : p)}
                      className={`px-3.5 py-2 rounded-xl text-[12px] font-semibold transition-all border-2 ${
                        active 
                          ? 'border-slate-900 dark:border-white bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-md' 
                          : 'border-transparent bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {p}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          <div className="lg:col-span-2">
            <div className="sticky top-24">
              <div className="rounded-2xl p-7 shadow-xl relative overflow-hidden mb-4" style={{ background: tier.gradient, color: tier.textOnCard }}>
                <div className="absolute inset-0 opacity-[0.14] mix-blend-overlay pointer-events-none" style={{ background: `conic-gradient(from 200deg at 80% 15%, ${tier.accent}, transparent 35%, ${tier.accent} 55%, transparent 80%, ${tier.accent})` }} />
                <div className="absolute -top-12 -right-12 w-48 h-48 rounded-full blur-[60px] opacity-25 pointer-events-none" style={{ background: tier.accent }} />

                <div className="relative">
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] mb-1" style={{ color: tier.accent }}>Loan Summary</p>
                  <p className="text-[10px] opacity-50 mb-6 font-mono" style={{ fontFamily: 'var(--font-mono)' }}>{selectedTerm.months}-month · 3% / mo</p>

                  <div className="mb-6">
                    <div className="flex justify-between items-end mb-1">
                      <p className="text-[10px] font-bold uppercase tracking-[0.2em] opacity-70" style={{ color: tier.accent }}>You receive</p>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded border opacity-90" style={{ borderColor: `${tier.accent}55`, color: tier.accent, background: `${tier.accent}15` }}>
                        To {selectedPayoutLabel}
                      </span>
                    </div>
                    <p className="font-mono text-5xl font-semibold tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
                      ₱{amount.toLocaleString('en-PH')}
                    </p>
                  </div>

                  <div className="flex flex-col gap-3 mb-6">
                    {[
                      { label: 'Monthly payment', value: `₱${monthly.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` },
                      { label: 'Total repayment', value: `₱${totalRepay.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` },
                      { label: 'Total interest',  value: `₱${totalInterest.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` },
                    ].map(row => (
                      <div key={row.label} className="flex items-center justify-between">
                        <span className="text-[12px] opacity-60">{row.label}</span>
                        <span className="font-mono text-[13px] font-semibold tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>{row.value}</span>
                      </div>
                    ))}
                  </div>

                  <div className="mb-6">
                    <div className="flex justify-between text-[11px] mb-1.5 opacity-60">
                      <span>Credit utilization after</span>
                      <span className="font-mono" style={{ fontFamily: 'var(--font-mono)' }}>{utilAfter}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ background: `${tier.accent}22` }}>
                      <div className="h-full rounded-full transition-all duration-300" style={{ width: `${utilAfter}%`, background: utilAfter > 80 ? '#F0897A' : tier.accent }} />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl mb-6" style={{ background: `${tier.accent}15`, border: `1px solid ${tier.accent}30` }}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={tier.accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
                    </svg>
                    <span className="font-mono text-[11px]" style={{ color: tier.accent, fontFamily: 'var(--font-mono)' }}>
                      First payment due {new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </span>
                  </div>

                  <SubmitButton canApply={canApply} amount={amount} accent={tier.accent} />
                  <p className="text-center text-[11px] opacity-40 mt-3" style={{ fontFamily: 'var(--font-mono)' }}>
                    Funds are disbursed immediately upon confirmation.
                  </p>
                </div>
              </div>

              <div className="rounded-xl p-4 border border-slate-200/60 dark:border-white/[0.05]" style={{ background: 'rgba(100,100,100,0.03)' }}>
                <p className="text-[11px] leading-relaxed text-slate-500 dark:text-neutral-600">
                  By confirming, you agree to a <strong className="text-slate-700 dark:text-neutral-400">3% monthly interest</strong> on diminishing balance. Payments are settled at the branch or via your loan officer. Late payments may affect your credit standing.
                </p>
              </div>

            </div>
          </div>

        </div>
      </form>
    </div>
  )
}

function PayoutOption({ active, onClick, icon, iconBg, iconColor, title, subtitle }: {
  active: boolean; onClick: () => void
  icon: React.ReactNode; iconBg?: string; iconColor?: string
  title: string; subtitle: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-3 p-4 rounded-xl border text-left transition-all ${
        active
          ? 'border-slate-900 dark:border-white bg-slate-50 dark:bg-white/10 shadow-md'
          : 'bg-black/[0.03] dark:bg-white/[0.04] border-transparent hover:bg-black/[0.05] dark:hover:bg-white/[0.06]'
      }`}
    >
      {iconBg ? (
        <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: iconBg, color: iconColor }}>
          {icon}
        </div>
      ) : icon}
      <div className="flex-1 min-w-0">
        <p className={`text-[14px] font-bold truncate ${active ? 'text-slate-900 dark:text-white' : 'text-slate-900 dark:text-white'}`}>{title}</p>
        <p className={`text-[12px] mt-0.5 truncate ${active ? 'text-slate-600 dark:text-slate-300' : 'text-slate-500 dark:text-neutral-400'}`}>{subtitle}</p>
      </div>
      {active ? (
        <div className="w-5 h-5 rounded-full bg-slate-900 dark:bg-white flex items-center justify-center flex-shrink-0">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="text-white dark:text-slate-900">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </div>
      ) : (
        <div className="w-5 h-5 rounded-full border-2 border-slate-300 dark:border-white/20 flex-shrink-0" />
      )}
    </button>
  )
}

function NewPayoutForm({ newMethod, setNewMethod, onCancel }: {
  newMethod: NewPayoutForm
  setNewMethod: (v: NewPayoutForm) => void
  onCancel: () => void
}) {
  const [tab, setTab] = useState<'ewallet' | 'bank'>(newMethod.bank_name ? 'bank' : 'ewallet')
  const [bankSearchOpen, setBankSearchOpen] = useState(false)
  const [bankQuery, setBankQuery] = useState('')

  const filteredBanks = BANKS.filter(b => b.name.toLowerCase().includes(bankQuery.toLowerCase()))

  return (
    <div className="p-4 rounded-xl border border-slate-900 dark:border-white bg-slate-50 dark:bg-white/5 flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.05]">
        {(['ewallet', 'bank'] as const).map(t => (
          <button
            key={t}
            type="button"
            onClick={() => { setTab(t); setNewMethod({ ...newMethod, method_type: t === 'ewallet' ? 'gcash' : 'bank_transfer', bank_name: '', label: '' }) }}
            className={`py-2 rounded-lg text-[12px] font-bold transition-all ${
              tab === t
                ? 'bg-white dark:bg-white/10 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 dark:text-neutral-500'
            }`}
          >
            {t === 'ewallet' ? 'E-Wallet' : 'Bank'}
          </button>
        ))}
      </div>

      {tab === 'ewallet' && (
        <div className="grid grid-cols-3 gap-2">
          {EWALLETS.map(w => {
            const active = newMethod.label === w.label
            return (
              <button
                key={w.key}
                type="button"
                onClick={() => setNewMethod({ ...newMethod, method_type: w.method_type, label: w.label, bank_name: '' })}
                className={`flex flex-col items-center gap-1.5 py-3 rounded-xl transition-all border-2 ${
                  active
                    ? 'border-slate-900 dark:border-white bg-white dark:bg-white/10 shadow-sm'
                    : 'border-transparent bg-white dark:bg-white/[0.03] hover:border-slate-300 dark:hover:border-white/20'
                }`}
              >
                <LogoBadge label={w.label} size={32} />
                <span className={`text-[11px] font-semibold ${active ? 'text-slate-900 dark:text-white' : 'text-slate-700 dark:text-neutral-300'}`}>
                  {w.label}
                </span>
              </button>
            )
          })}
        </div>
      )}

      {tab === 'bank' && (
        <div className="relative">
          <button
            type="button"
            onClick={() => setBankSearchOpen(o => !o)}
            className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-[var(--surface)] border border-slate-200 dark:border-white/10 text-left"
          >
            {newMethod.bank_name ? (
              <span className="flex items-center gap-2.5">
                <LogoBadge label={newMethod.bank_name} size={24} />
                <span className="text-[14px] font-semibold text-slate-900 dark:text-white">{newMethod.bank_name}</span>
              </span>
            ) : (
              <span className="text-[14px] text-slate-400">Select your bank</span>
            )}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`text-slate-400 transition-transform ${bankSearchOpen ? 'rotate-180' : ''}`}>
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>

          {bankSearchOpen && (
            <div className="absolute z-20 mt-2 w-full rounded-xl border border-slate-200 dark:border-white/10 bg-[var(--surface)] shadow-lg overflow-hidden">
              <div className="p-2 border-b border-slate-100 dark:border-white/10">
                <input
                  autoFocus
                  value={bankQuery}
                  onChange={e => setBankQuery(e.target.value)}
                  placeholder="Search banks…"
                  style={{ fontSize: 16 }}
                  className="w-full px-3 py-2 rounded-lg text-[14px] bg-black/[0.04] dark:bg-white/[0.06] outline-none text-slate-900 dark:text-white placeholder:text-slate-400"
                />
              </div>
              <div className="max-h-52 overflow-y-auto custom-scrollbar">
                {filteredBanks.length > 0 ? filteredBanks.map(bank => (
                  <button
                    key={bank.name}
                    type="button"
                    onClick={() => {
                      setNewMethod({ ...newMethod, method_type: 'bank_transfer', bank_name: bank.name, label: '' })
                      setBankSearchOpen(false)
                      setBankQuery('')
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 text-left hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors"
                  >
                    <LogoBadge label={bank.name} size={24} />
                    <span className="text-[13px] font-medium text-slate-800 dark:text-neutral-200">{bank.name}</span>
                  </button>
                )) : (
                  <p className="px-3 py-4 text-[13px] text-slate-400 text-center">No banks match "{bankQuery}"</p>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-col gap-2.5">
        <input
          className={inputClass}
          style={{ fontSize: 16 }}
          placeholder="Account holder name"
          value={newMethod.account_name}
          onChange={e => setNewMethod({ ...newMethod, account_name: e.target.value })}
        />
        <input
          className={inputClass}
          style={{ fontSize: 16 }}
          placeholder={tab === 'ewallet' ? 'Mobile number (09XX XXX XXXX)' : 'Account number'}
          inputMode="numeric"
          value={newMethod.account_number}
          onChange={e => setNewMethod({ ...newMethod, account_number: e.target.value.replace(/[^\d]/g, '') })}
        />
        {tab === 'bank' && !newMethod.bank_name && (
          <p className="text-[11px] text-[var(--gold)] flex items-center gap-1.5">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            Select a bank above to continue
          </p>
        )}
      </div>

      <button type="button" onClick={onCancel} className="text-[13px] font-semibold text-slate-500 dark:text-neutral-400 self-start">
        Cancel
      </button>
    </div>
  )
}

function TransactionOverlay({
  phase, amount, disbursementMethod, tier,
}: {
  phase: Phase
  amount: number
  disbursementMethod?: string
  tier: typeof TIERS[number]
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div
        className="w-full max-w-sm mx-4 rounded-2xl p-8 flex flex-col items-center text-center shadow-2xl transition-all duration-300"
        style={{ background: tier.gradient, color: tier.textOnCard }}
      >
        {phase === 'processing' && (
          <>
            <div className="relative w-16 h-16 mb-6">
              <svg className="animate-spin" width="64" height="64" viewBox="0 0 64 64" fill="none">
                <circle cx="32" cy="32" r="26" stroke={`${tier.accent}22`} strokeWidth="5" />
                <circle
                  cx="32" cy="32" r="26" stroke={tier.accent} strokeWidth="5"
                  strokeLinecap="round" strokeDasharray="163" strokeDashoffset="120"
                />
              </svg>
            </div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] mb-2" style={{ color: tier.accent }}>
              Processing
            </p>
            <p className="font-mono text-3xl font-semibold tabular-nums mb-1" style={{ fontFamily: 'var(--font-mono)' }}>
              ₱{amount.toLocaleString('en-PH')}
            </p>
            <p className="text-[13px] opacity-70">
              Sending to {disbursementMethod ?? 'your account'}…
            </p>
          </>
        )}

        {phase === 'success' && (
          <>
            <div
              className="w-16 h-16 rounded-full flex items-center justify-center mb-6"
              style={{ background: `${tier.accent}22`, border: `2px solid ${tier.accent}` }}
            >
              <svg
                width="30" height="30" viewBox="0 0 24 24" fill="none"
                stroke={tier.accent} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"
                style={{ animation: 'checkmark 0.4s ease-out' }}
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] mb-2" style={{ color: tier.accent }}>
              Transaction Complete
            </p>
            <p className="font-mono text-3xl font-semibold tabular-nums mb-1" style={{ fontFamily: 'var(--font-mono)' }}>
              ₱{amount.toLocaleString('en-PH')}
            </p>
            <p className="text-[13px] opacity-70">
              Sent to {disbursementMethod ?? 'your account'}
            </p>
          </>
        )}
      </div>
    </div>
  )
}