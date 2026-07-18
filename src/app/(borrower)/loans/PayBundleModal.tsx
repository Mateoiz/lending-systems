// src/app/(borrower)/loans/PayBundleModal.tsx
'use client'

import { useState, useActionState, useCallback, useEffect } from 'react'
import { useFormStatus } from 'react-dom'
import { useRouter } from 'next/navigation'
import { payMonthlyBundle, recordExternalPayment } from '@/app/actions/loans'
import { LogoBadge, colorFor } from '@/lib/payment-catalog'

// ─── Types ────────────────────────────────────────────────────────────────────
type Allocation = {
  loan_id: string
  amount: number
  loanPrincipal?: number
  installmentNo?: number
}

type PaymentMethodItem = {
  value: string
  label: string
  isLogo: boolean
  needsRef: boolean
  needsCard?: boolean
  icon?: React.ReactNode
}

type PaymentGroup = {
  group: string
  methods: PaymentMethodItem[]
}

// ─── Payment methods ──────────────────────────────────────────────────────────
const PAYMENT_GROUPS: PaymentGroup[] = [
  {
    group: 'E-Wallets',
    methods: [
      { value: 'gcash',  label: 'GCash', isLogo: true, needsRef: true },
      { value: 'maya',   label: 'Maya',  isLogo: true, needsRef: true },
    ],
  },
  {
    group: 'Cards & Bank',
    methods: [
      {
        value: 'card', label: 'Debit / Credit Card', isLogo: false, needsCard: true, needsRef: false,
        icon: <><rect x="1" y="4" width="22" height="16" rx="2" strokeLinecap="round" strokeLinejoin="round"/><line x1="1" y1="10" x2="23" y2="10"/></>,
      },
      {
        value: 'bank_transfer', label: 'Bank Transfer', isLogo: false, needsRef: true,
        icon: <path strokeLinecap="round" strokeLinejoin="round" d="M3 21h18M3 10h18M5 6l7-3 7 3M4 10v11m16-11v11M8 14v3m4-3v3m4-3v3" />,
      },
    ],
  },
  {
    group: 'In Person',
    methods: [
      {
        value: 'cash', label: 'Cash', isLogo: false, needsRef: false,
        icon: <><rect x="2" y="6" width="20" height="12" rx="2" strokeLinecap="round" strokeLinejoin="round"/><circle cx="12" cy="12" r="2" strokeLinecap="round" strokeLinejoin="round"/><path strokeLinecap="round" strokeLinejoin="round" d="M6 12h.01M18 12h.01"/></>,
      },
      {
        value: 'check', label: 'Check', isLogo: false, needsRef: true,
        icon: <><rect x="3" y="5" width="18" height="14" rx="2" strokeLinecap="round" strokeLinejoin="round"/><path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M7 15h4m4 0h2"/></>,
      },
    ],
  },
]

const ALL_METHODS = PAYMENT_GROUPS.flatMap(g => g.methods)

// FIX: #04120f read as near-black-on-black against the coral overdue accent
// (#F0897A) once the hero card started passing a dynamic `accent`. Pick a
// legible ink color per-accent instead of hardcoding one.
function inkFor(accent: string) {
  return accent.toLowerCase() === '#f0897a' ? '#3a0f09' : '#04120f'
}

// ─── Submit button ────────────────────────────────────────────────────────────
function SubmitBtn({ label, accent, disabled }: { label: string; accent: string; disabled?: boolean }) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending || disabled}
      className="w-full py-3.5 sm:py-3 rounded-xl text-[15px] sm:text-[14px] font-extrabold transition-all hover:brightness-105 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-md"
      style={{ background: accent, color: inkFor(accent) }}
    >
      {pending ? (
        <>
          <svg className="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
            <circle cx="12" cy="12" r="9" strokeOpacity="0.25" />
            <path d="M21 12a9 9 0 0 0-9-9" strokeLinecap="round" />
          </svg>
          Processing…
        </>
      ) : label}
    </button>
  )
}

// ─── Card number formatter ────────────────────────────────────────────────────
function fmtCard(raw: string) {
  return raw.replace(/\D/g, '').slice(0, 16).replace(/(.{4})/g, '$1 ').trim()
}

function fmtExpiry(raw: string) {
  const d = raw.replace(/\D/g, '').slice(0, 4)
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d
}

// ─── Main modal ───────────────────────────────────────────────────────────────
export default function PayBundleModal({
  allocations,
  totalAmount,
  walletBalance,
  monthLabel,
  loanCount,
  isOverdue = false,
  accent = '#3ED9BE',
}: {
  allocations: Allocation[]
  totalAmount: number
  walletBalance: number
  monthLabel: string
  loanCount: number
  isOverdue?: boolean
  accent?: string
}) {
  const router = useRouter()

  const [open, setOpen]     = useState(false)
  const [tab, setTab]       = useState<'wallet' | 'external'>('wallet')
  const [confirmed, setConfirmed] = useState(false) // wallet confirmation step

  // External payment fields
  const [method,     setMethod]     = useState('gcash')
  const [reference,  setReference]  = useState('')
  const [cardNumber, setCardNumber] = useState('')
  const [cardExpiry, setCardExpiry] = useState('')
  const [cardCvv,    setCardCvv]    = useState('')
  const [cardName,   setCardName]   = useState('')

  // Separate action state instances so they never bleed into each other
  const [walletState,   walletAction]   = useActionState(payMonthlyBundle,      null)
  const [externalState, externalAction] = useActionState(recordExternalPayment, null)

  const insufficientFunds      = walletBalance < totalAmount
  const currentMethodConfig    = ALL_METHODS.find(m => m.value === method)
  const cardDigits             = cardNumber.replace(/\s/g, '')

  // After success: refresh server data then close
  const walletDone   = walletState?.success   === true
  const externalDone = externalState?.success === true
  const anyDone       = walletDone || externalDone

  useEffect(() => {
    if (anyDone) {
      // Refresh the page data so installments show as paid
      router.refresh()
    }
  }, [anyDone, router])

  // Reset local state every time the modal is opened/closed
  const openModal = useCallback(() => {
    setTab('wallet')
    setConfirmed(false)
    setMethod('gcash')
    setReference('')
    setCardNumber('')
    setCardExpiry('')
    setCardCvv('')
    setCardName('')
    setOpen(true)
  }, [])

  const closeModal = useCallback(() => {
    setOpen(false)
    // Small delay so the close animation plays before state resets
    setTimeout(() => setConfirmed(false), 300)
  }, [])

  // Close on Escape key
  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') closeModal() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, closeModal])

  // Card submit validation
  const cardValid = method !== 'card' || (
    cardDigits.length === 16 &&
    cardExpiry.length === 5 &&
    cardCvv.length >= 3 &&
    cardName.trim().length > 0
  )
  const refValid = !currentMethodConfig?.needsRef || reference.trim().length > 0
  const externalSubmitDisabled = !cardValid || !refValid

  // ── Trigger button ─────────────────────────────────────────────────────────
  // FIX: previously the whole "Pay ₱X,XXX.XX now" string lived inside one
  // inline-width button, so once the amount hit four digits the string wrapped
  // onto two lines ("Pay ₱1,290.28 / now"). This is now a fixed full-width
  // pill with a constant short label ("Pay Bill") and the amount as a
  // separate right-aligned block — the label never wraps regardless of
  // how large the balance gets, matching the Spaylater/Atome bill-pay pattern.
  if (!open) {
    return (
      <button
        type="button"
        onClick={openModal}
        className="w-full flex items-center justify-between gap-3 px-6 py-4 rounded-2xl text-[15px] font-extrabold transition-all shadow-xl hover:brightness-105 active:scale-[0.98]"
        style={{ background: accent, color: inkFor(accent) }}
      >
        <span className="flex items-center gap-2">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="6" width="20" height="14" rx="3"/><path d="M2 10h20"/></svg>
          Pay Bill
        </span>
        <span className="font-mono tabular-nums opacity-90">
          ₱{totalAmount.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
        </span>
      </button>
    )
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 text-left">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={closeModal}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pay-bundle-title"
        className="relative w-full max-w-md flex flex-col shadow-2xl bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.1] rounded-t-[2rem] rounded-b-none sm:rounded-2xl max-h-[90dvh] overflow-hidden"
      >

        {/* Mobile drag handle */}
        <div className="absolute top-3 left-1/2 -translate-x-1/2 w-12 h-1.5 rounded-full bg-slate-200 dark:bg-white/20 sm:hidden z-10" />

        {/* ── Success state ── */}
        {anyDone ? (
          <div className="flex flex-col items-center gap-4 py-16 px-6 text-center">
            <div className="w-20 h-20 rounded-full flex items-center justify-center bg-emerald-500/10 border border-emerald-500/25">
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
            </div>
            <div>
              <p className="text-[20px] font-bold text-slate-900 dark:text-white mb-2">Payment recorded</p>
              <p className="text-[14px] text-slate-500 dark:text-neutral-400 max-w-[280px] mx-auto leading-relaxed">
                {walletDone
                  ? `₱${totalAmount.toLocaleString('en-PH', { minimumFractionDigits: 2 })} was deducted from your wallet and applied across ${loanCount} loan${loanCount !== 1 ? 's' : ''}.`
                  : `Your ${monthLabel} payment has been recorded for ${loanCount} loan${loanCount !== 1 ? 's' : ''}. It may take a moment to verify.`}
              </p>
            </div>
            <button
              type="button"
              onClick={closeModal}
              className="mt-4 px-10 py-3.5 rounded-xl text-[15px] font-bold bg-slate-100 dark:bg-white/[0.08] text-slate-700 dark:text-neutral-200 hover:bg-slate-200 dark:hover:bg-white/[0.12] transition-colors w-full sm:w-auto"
            >
              Done
            </button>
          </div>

        ) : (
          <>
            {/* ── Header ── */}
            <div className="px-6 pt-10 sm:pt-6 pb-5 border-b border-dashed border-slate-200 dark:border-white/[0.08] shrink-0">
              <div className="flex items-start justify-between mb-5">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-slate-400 dark:text-neutral-500 mb-1">
                    Paying for {monthLabel}
                  </p>
                  <p
                    id="pay-bundle-title"
                    className="font-mono text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white tabular-nums tracking-tight"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    ₱{totalAmount.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                  </p>
                  {isOverdue && (
                    <p className="mt-1.5 text-[12px] font-medium text-[#F0897A] flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#F0897A] inline-block" />
                      Overdue — please pay as soon as possible
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={closeModal}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/10 transition-colors flex-shrink-0 mt-1"
                  aria-label="Close modal"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                  </svg>
                </button>
              </div>

              {/* Loan breakdown */}
              <div className="flex flex-col gap-1.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] p-3 border border-slate-100 dark:border-white/5">
                {allocations.map((a, i) => (
                  <div key={a.loan_id} className="flex items-center justify-between text-[13px]">
                    <span className="text-slate-500 dark:text-neutral-400">
                      {a.loanPrincipal != null
                        ? `Loan ₱${a.loanPrincipal.toLocaleString('en-PH')}${a.installmentNo ? ` · Installment #${a.installmentNo}` : ''}`
                        : `Loan ${i + 1}`}
                    </span>
                    <span className="font-mono font-semibold text-slate-700 dark:text-neutral-300 tabular-nums">
                      ₱{a.amount.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                ))}
                {allocations.length > 1 && (
                  <div className="flex items-center justify-between text-[12px] pt-1.5 mt-1 border-t border-slate-200 dark:border-white/[0.06]">
                    <span className="font-bold text-slate-600 dark:text-neutral-400">Total</span>
                    <span className="font-mono font-bold text-slate-800 dark:text-white tabular-nums">
                      ₱{totalAmount.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* ── Scrollable body ── */}
            <div className="px-6 py-5 overflow-y-auto overscroll-contain flex flex-col gap-5 pb-[max(env(safe-area-inset-bottom),24px)]">

              {/* Tabs */}
              <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-xl bg-slate-100 dark:bg-white/[0.05]">
                {(['wallet', 'external'] as const).map(t => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => { setTab(t); setConfirmed(false) }}
                    className={`py-2.5 rounded-lg text-[13px] font-bold transition-all flex items-center justify-center gap-2 ${
                      tab === t
                        ? 'bg-white dark:bg-[#1f232b] text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                    }`}
                  >
                    {t === 'wallet' ? (
                      <><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="6" width="20" height="14" rx="2"/><path d="M16 12h.01"/><path d="M2 10h20"/></svg> From Wallet</>
                    ) : (
                      <><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 21h18M3 10h18M5 6l7-3 7 3M4 10v11m16-11v11"/></svg> Bank / E-wallet</>
                    )}
                  </button>
                ))}
              </div>

              {/* ── Wallet tab ── */}
              {tab === 'wallet' && (
                <form action={walletAction} className="flex flex-col gap-4">
                  <input type="hidden" name="allocations" value={JSON.stringify(allocations)} />

                  {/* Balance display */}
                  <div className={`flex items-center justify-between px-5 py-4 rounded-xl border ${
                    insufficientFunds
                      ? 'bg-[#A23B2E]/[0.05] border-[#A23B2E]/20'
                      : 'bg-slate-50 dark:bg-white/[0.03] border-slate-200 dark:border-white/[0.08]'
                  }`}>
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-full flex items-center justify-center"
                        style={{ background: insufficientFunds ? 'rgba(162,59,46,0.1)' : `${accent}18` }}
                      >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={insufficientFunds ? '#A23B2E' : accent} strokeWidth="2">
                          <rect x="2" y="6" width="20" height="14" rx="2"/><path d="M16 12h.01"/><path d="M2 10h20"/>
                        </svg>
                      </div>
                      <span className="text-[14px] font-medium text-slate-500 dark:text-neutral-400">Wallet balance</span>
                    </div>
                    <span className="font-mono text-[18px] font-bold text-slate-900 dark:text-white tabular-nums">
                      ₱{walletBalance.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                    </span>
                  </div>

                  {/* Balance after */}
                  {!insufficientFunds && (
                    <div className="flex items-center justify-between px-2 text-[13px]">
                      <span className="text-slate-400 dark:text-neutral-500">Balance after payment</span>
                      <span className="font-mono font-semibold text-slate-600 dark:text-neutral-300 tabular-nums">
                        ₱{(walletBalance - totalAmount).toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  )}

                  {/* Server error */}
                  {walletState?.error && (
                    <p className="text-[13px] font-medium text-[#A23B2E] dark:text-[#F0897A] bg-[#A23B2E]/5 p-3 rounded-lg border border-[#A23B2E]/20 flex items-center gap-2">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                      {walletState.error}
                    </p>
                  )}

                  <div className="mt-1">
                    {insufficientFunds ? (
                      <div className="text-[13px] text-amber-600 dark:text-amber-400 text-center px-4 leading-relaxed bg-amber-500/10 py-4 rounded-xl border border-amber-500/20">
                        You&apos;re short{' '}
                        <strong>₱{(totalAmount - walletBalance).toLocaleString('en-PH', { minimumFractionDigits: 2 })}</strong>.
                        <br/>Top up your wallet or use the Bank / E-wallet tab instead.
                      </div>
                    ) : !confirmed ? (
                      /* Confirmation step — prevents accidental taps */
                      <div className="flex flex-col gap-3">
                        <div className="px-4 py-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.06] text-[13px] text-slate-600 dark:text-neutral-400 leading-relaxed">
                          This will deduct{' '}
                          <strong className="text-slate-900 dark:text-white">
                            ₱{totalAmount.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                          </strong>{' '}
                          from your wallet immediately across {loanCount} loan{loanCount !== 1 ? 's' : ''}.
                        </div>
                        <button
                          type="button"
                          onClick={() => setConfirmed(true)}
                          className="w-full py-3.5 rounded-xl text-[14px] font-extrabold transition-all hover:brightness-105 active:scale-[0.98] flex items-center justify-center gap-2 shadow-md"
                          style={{ background: accent, color: inkFor(accent) }}
                        >
                          Confirm — Pay ₱{totalAmount.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                        </button>
                      </div>
                    ) : (
                      <SubmitBtn
                        label={`Pay ₱${totalAmount.toLocaleString('en-PH', { minimumFractionDigits: 2 })} from wallet`}
                        accent={accent}
                      />
                    )}
                  </div>
                </form>
              )}

              {/* ── External tab ── */}
              {tab === 'external' && (
                <form action={externalAction} className="flex flex-col gap-5">
                  <input type="hidden" name="allocations" value={JSON.stringify(allocations)} />
                  <input type="hidden" name="method"      value={method} />
                  {/* FIX: only emit the card reference once a full 16-digit
                      number is present — previously this could silently emit
                      "Card ending " with an empty suffix if the user switched
                      tabs before finishing the card field (harmless today
                      because the submit button is disabled via cardValid,
                      but this keeps the hidden field itself honest). */}
                  {method === 'card' && cardDigits.length === 16 && (
                    <input type="hidden" name="reference_number" value={`Card ending ${cardDigits.slice(-4)}`} />
                  )}

                  {/* Grouped method selector */}
                  <div className="flex flex-col gap-4">
                    {PAYMENT_GROUPS.map(group => (
                      <div key={group.group} className="flex flex-col gap-2">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-500 pl-1">
                          {group.group}
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          {group.methods.map(m => {
                            const active = method === m.value
                            const iconColor = m.isLogo ? undefined : colorFor(m.label)
                            return (
                              <button
                                key={m.value}
                                type="button"
                                onClick={() => { setMethod(m.value); setReference('') }}
                                className={`flex items-center gap-3 px-4 py-3.5 rounded-xl transition-all border-2 text-left ${
                                  active
                                    ? 'border-slate-900 dark:border-white bg-slate-50 dark:bg-white/10 shadow-sm'
                                    : 'border-transparent bg-slate-50 dark:bg-white/[0.03] hover:border-slate-300 dark:hover:border-white/20'
                                }`}
                              >
                                {m.isLogo ? (
                                  <LogoBadge label={m.label} size={28} />
                                ) : (
                                  <div
                                    className="w-[28px] h-[28px] rounded-lg flex items-center justify-center flex-shrink-0"
                                    style={{ background: `${iconColor}1c`, color: iconColor }}
                                  >
                                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                      {m.icon}
                                    </svg>
                                  </div>
                                )}
                                <span className={`text-[13px] font-semibold leading-tight ${active ? 'text-slate-900 dark:text-white' : 'text-slate-600 dark:text-neutral-400'}`}>
                                  {m.label}
                                </span>
                                {active && (
                                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="ml-auto text-slate-900 dark:text-white flex-shrink-0">
                                    <polyline points="20 6 9 17 4 12"/>
                                  </svg>
                                )}
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Card fields */}
                  {method === 'card' && (
                    <div className="flex flex-col gap-3 p-5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.08]">
                      <div className="flex flex-col gap-2">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-500">Card Number</label>
                        <input
                          type="text" inputMode="numeric" maxLength={19} value={cardNumber}
                          onChange={e => setCardNumber(fmtCard(e.target.value))}
                          placeholder="1234 5678 9012 3456"
                          className="px-4 py-3.5 rounded-xl bg-white dark:bg-white/[0.05] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 font-mono transition-all"
                          style={{ fontSize: 16 }}
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="flex flex-col gap-2">
                          <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-500">Expiry</label>
                          <input
                            type="text" inputMode="numeric" maxLength={5} value={cardExpiry}
                            onChange={e => setCardExpiry(fmtExpiry(e.target.value))}
                            placeholder="MM/YY"
                            className="px-4 py-3.5 rounded-xl bg-white dark:bg-white/[0.05] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 font-mono transition-all"
                            style={{ fontSize: 16 }}
                          />
                        </div>
                        <div className="flex flex-col gap-2">
                          <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-500">CVV</label>
                          <input
                            type="password" inputMode="numeric" maxLength={4} value={cardCvv}
                            onChange={e => setCardCvv(e.target.value.replace(/\D/g, ''))}
                            placeholder="•••"
                            className="px-4 py-3.5 rounded-xl bg-white dark:bg-white/[0.05] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 font-mono transition-all"
                            style={{ fontSize: 16 }}
                          />
                        </div>
                      </div>
                      <div className="flex flex-col gap-2">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-500">Name on Card</label>
                        <input
                          type="text" value={cardName}
                          onChange={e => setCardName(e.target.value)}
                          placeholder="Juan Dela Cruz"
                          className="px-4 py-3.5 rounded-xl bg-white dark:bg-white/[0.05] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 transition-all"
                          style={{ fontSize: 16 }}
                        />
                      </div>
                      {/* Card validation hint */}
                      {!cardValid && (cardNumber.length > 0 || cardExpiry.length > 0) && (
                        <p className="text-[11px] text-slate-400 dark:text-neutral-500">Complete all card fields to continue.</p>
                      )}
                    </div>
                  )}

                  {/* Reference number */}
                  {currentMethodConfig?.needsRef && (
                    <div className="flex flex-col gap-2">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-500 pl-1">
                        Reference / Receipt No.
                        <span className="text-red-400 ml-0.5">*</span>
                      </label>
                      <input
                        type="text" name="reference_number" value={reference}
                        onChange={e => setReference(e.target.value)}
                        placeholder={method === 'check' ? 'Check No.' : 'Transaction reference no.'}
                        className="px-4 py-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 transition-all"
                        style={{ fontSize: 16 }}
                      />
                    </div>
                  )}

                  {/* Server error */}
                  {externalState?.error && (
                    <p className="text-[13px] font-medium text-[#A23B2E] dark:text-[#F0897A] bg-[#A23B2E]/5 p-3 rounded-lg border border-[#A23B2E]/20 flex items-center gap-2">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                      {externalState.error}
                    </p>
                  )}

                  <div className="mt-1">
                    <p className="text-[12px] text-slate-500 dark:text-neutral-500 leading-relaxed mb-4 text-center sm:text-left px-1">
                      This payment will be recorded for each loan due this month. Keep your receipt for manual verification.
                    </p>
                    <SubmitBtn
                      label="Record payment"
                      accent={accent}
                      disabled={externalSubmitDisabled}
                    />
                  </div>
                </form>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}