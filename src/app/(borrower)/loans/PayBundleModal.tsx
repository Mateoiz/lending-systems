// src/app/(borrower)/loans/PayBundleModal.tsx
'use client'

import { useState, useActionState } from 'react'
import { useFormStatus } from 'react-dom'
import { payMonthlyBundle, recordExternalPayment } from '@/app/actions/loans'
import { LogoBadge, colorFor } from '@/lib/payment-catalog'

type Allocation = { loan_id: string; amount: number; loanPrincipal?: number; installmentNo?: number }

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

const PAYMENT_GROUPS: PaymentGroup[] = [
  {
    group: 'E-Wallets',
    methods: [
      { value: 'gcash', label: 'GCash', isLogo: true, needsRef: true },
      { value: 'maya', label: 'Maya', isLogo: true, needsRef: true },
    ],
  },
  {
    group: 'Cards & Bank',
    methods: [
      {
        value: 'card', label: 'Debit / Credit Card', isLogo: false, needsCard: true, needsRef: false,
        icon: <><rect x="1" y="4" width="22" height="16" rx="2" strokeLinecap="round" strokeLinejoin="round"/><line x1="1" y1="10" x2="23" y2="10"/></>
      },
      {
        value: 'bank_transfer', label: 'Bank Transfer', isLogo: false, needsRef: true,
        icon: <path strokeLinecap="round" strokeLinejoin="round" d="M3 21h18M3 10h18M5 6l7-3 7 3M4 10v11m16-11v11M8 14v3m4-3v3m4-3v3" />
      },
    ],
  },
  {
    group: 'In Person',
    methods: [
      {
        value: 'cash', label: 'Cash', isLogo: false, needsRef: false,
        icon: <><rect x="2" y="6" width="20" height="12" rx="2" strokeLinecap="round" strokeLinejoin="round"/><circle cx="12" cy="12" r="2" strokeLinecap="round" strokeLinejoin="round"/><path strokeLinecap="round" strokeLinejoin="round" d="M6 12h.01M18 12h.01"/></>
      },
      {
        value: 'check', label: 'Check', isLogo: false, needsRef: true,
        icon: <><rect x="3" y="5" width="18" height="14" rx="2" strokeLinecap="round" strokeLinejoin="round"/><path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M7 15h4m4 0h2"/></>
      },
    ],
  },
]

const ALL_METHODS = PAYMENT_GROUPS.flatMap(g => g.methods)

function SubmitBtn({ label, accent, disabled }: { label: string; accent: string; disabled?: boolean }) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending || disabled}
      className="w-full py-3.5 sm:py-3 rounded-xl text-[15px] sm:text-[14px] font-extrabold transition-all hover:brightness-105 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-md"
      style={{ background: accent, color: '#0a0f18' }}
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

export default function PayBundleModal({
  allocations,
  totalAmount,
  walletBalance,
  monthLabel,
  loanCount,
  accent = '#3ED9BE',
}: {
  allocations: Allocation[]
  totalAmount: number
  walletBalance: number
  monthLabel: string
  loanCount: number
  accent?: string
}) {
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<'wallet' | 'external'>('wallet')
  const [method, setMethod] = useState('gcash')
  const [reference, setReference] = useState('')
  const [cardNumber, setCardNumber] = useState('')
  const [cardExpiry, setCardExpiry] = useState('')
  const [cardCvv, setCardCvv] = useState('')
  const [cardName, setCardName] = useState('')
  
  const [walletState, walletAction] = useActionState(payMonthlyBundle, null)
  const [externalState, externalAction] = useActionState(recordExternalPayment, null)

  const state = tab === 'wallet' ? walletState : externalState
  const done = state?.success
  const insufficientFunds = walletBalance < totalAmount
  const currentMethodConfig = ALL_METHODS.find(m => m.value === method)

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full sm:w-auto px-8 py-4 sm:py-3.5 rounded-xl text-[15px] sm:text-[14px] font-extrabold text-[#04120f] transition-all shadow-xl hover:scale-105 active:scale-[0.98]"
        style={{ background: accent }}
      >
        Pay ₱{totalAmount.toLocaleString('en-PH')} now
      </button>
    )
  }

  return (
    // ── MOBILE: Flush bottom sheet | DESKTOP: Centered floating card ──
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 text-left">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity" onClick={() => setOpen(false)} />
      
      <div className="relative w-full max-w-md flex flex-col shadow-2xl bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.1] rounded-t-[2rem] rounded-b-none sm:rounded-2xl max-h-[90dvh] overflow-hidden">
        
        {/* Mobile Drag Indicator */}
        <div className="absolute top-3 left-1/2 -translate-x-1/2 w-12 h-1.5 rounded-full bg-slate-200 dark:bg-white/20 sm:hidden z-10" />

        {done ? (
          <div className="flex flex-col items-center gap-4 py-16 px-6 text-center">
            <div className="w-20 h-20 rounded-full flex items-center justify-center bg-emerald-500/10 border border-emerald-500/25">
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
            </div>
            <div>
              <p className="text-[20px] font-bold text-slate-900 dark:text-white mb-2">Payment recorded</p>
              <p className="text-[14px] text-slate-500 dark:text-neutral-400 max-w-[280px] mx-auto leading-relaxed">
                {tab === 'wallet'
                  ? `₱${totalAmount.toLocaleString('en-PH')} was deducted from your wallet and applied across ${loanCount} loan${loanCount !== 1 ? 's' : ''}.`
                  : `Your ${monthLabel} payment is on file for ${loanCount} loan${loanCount !== 1 ? 's' : ''}. It may take a moment to verify.`}
              </p>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="mt-4 px-10 py-3.5 rounded-xl text-[15px] font-bold bg-slate-100 dark:bg-white/[0.08] text-slate-700 dark:text-neutral-200 hover:bg-slate-200 dark:hover:bg-white/[0.12] transition-colors w-full sm:w-auto">
              Done
            </button>
          </div>
        ) : (
          <>
            {/* Header with big amount */}
            <div className="px-6 pt-10 sm:pt-6 pb-5 border-b border-slate-100 dark:border-white/[0.06] shrink-0">
              <div className="flex items-start justify-between mb-5">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-slate-400 dark:text-neutral-500 mb-1">
                    Paying for {monthLabel}
                  </p>
                  <p className="font-mono text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white tabular-nums tracking-tight" style={{ fontFamily: 'var(--font-mono)' }}>
                    ₱{totalAmount.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                  </p>
                </div>
                <button type="button" onClick={() => setOpen(false)} className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/10 transition-colors flex-shrink-0 mt-1">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </button>
              </div>

              {/* Breakdown of loans in this bundle */}
              <div className="flex flex-col gap-1.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] p-3 border border-slate-100 dark:border-white/5">
                {allocations.map((a, i) => (
                  <div key={a.loan_id} className="flex items-center justify-between text-[13px]">
                    <span className="text-slate-500 dark:text-neutral-400">
                      {a.loanPrincipal
                        ? `Loan ₱${a.loanPrincipal.toLocaleString('en-PH')}${a.installmentNo ? ` · #${a.installmentNo}` : ''}`
                        : `Loan ${i + 1}`}
                    </span>
                    <span className="font-mono font-semibold text-slate-700 dark:text-neutral-300 tabular-nums">
                      ₱{a.amount.toLocaleString('en-PH')}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Scrollable body with padding for safe-areas on mobile */}
            <div className="px-6 py-6 overflow-y-auto overscroll-contain flex flex-col gap-6 pb-[max(env(safe-area-inset-bottom),24px)] custom-scrollbar">
              
              {/* Tabs */}
              <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-xl bg-slate-100 dark:bg-white/[0.05]">
                <button
                  type="button"
                  onClick={() => setTab('wallet')}
                  className={`py-2.5 rounded-lg text-[13px] font-bold transition-all flex items-center justify-center gap-2 ${
                    tab === 'wallet' ? 'bg-white dark:bg-[#1f232b] text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                  }`}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="6" width="20" height="14" rx="2"/><path d="M16 12h.01"/><path d="M2 10h20"/></svg>
                  From Wallet
                </button>
                <button
                  type="button"
                  onClick={() => setTab('external')}
                  className={`py-2.5 rounded-lg text-[13px] font-bold transition-all flex items-center justify-center gap-2 ${
                    tab === 'external' ? 'bg-white dark:bg-[#1f232b] text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                  }`}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 21h18M3 10h18M5 6l7-3 7 3M4 10v11m16-11v11"/></svg>
                  Bank / E-wallet
                </button>
              </div>

              {tab === 'wallet' ? (
                <form action={walletAction} className="flex flex-col gap-5">
                  <div className={`flex items-center justify-between px-5 py-4 rounded-xl border ${insufficientFunds ? 'bg-[#A23B2E]/5 border-[#A23B2E]/20' : 'bg-slate-50 dark:bg-white/[0.03] border-slate-200 dark:border-white/[0.08]'}`}>
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${insufficientFunds ? 'bg-[#A23B2E]/10' : ''}`} style={{ background: insufficientFunds ? undefined : `${accent}18` }}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={insufficientFunds ? '#A23B2E' : accent} strokeWidth="2"><rect x="2" y="6" width="20" height="14" rx="2"/><path d="M16 12h.01"/><path d="M2 10h20"/></svg>
                      </div>
                      <span className="text-[14px] font-medium text-slate-500 dark:text-neutral-400">Wallet balance</span>
                    </div>
                    <span className="font-mono text-[18px] font-bold text-slate-900 dark:text-white tabular-nums">
                      ₱{walletBalance.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                    </span>
                  </div>

                  {!insufficientFunds && (
                    <div className="flex items-center justify-between px-2 text-[13px]">
                      <span className="text-slate-400 dark:text-neutral-500">Balance after payment</span>
                      <span className="font-mono font-semibold text-slate-600 dark:text-neutral-300">
                        ₱{(walletBalance - totalAmount).toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  )}

                  <input type="hidden" name="allocations" value={JSON.stringify(allocations)} />

                  {walletState?.error && (
                    <p className="text-[13px] font-medium text-[#A23B2E] dark:text-[#F0897A] bg-[#A23B2E]/5 p-3 rounded-lg border border-[#A23B2E]/20">⚠ {walletState.error}</p>
                  )}

                  <div className="mt-2">
                    {insufficientFunds ? (
                      <p className="text-[13px] text-amber-600 dark:text-amber-400 text-center px-4 leading-relaxed bg-amber-500/10 py-4 rounded-xl border border-amber-500/20">
                        You're short <strong>₱{(totalAmount - walletBalance).toLocaleString('en-PH', { minimumFractionDigits: 2 })}</strong>.<br/>Top up your wallet or use the Bank / E-wallet tab instead.
                      </p>
                    ) : (
                      <SubmitBtn label={`Pay ₱${totalAmount.toLocaleString('en-PH', { minimumFractionDigits: 2 })} from wallet`} accent={accent} />
                    )}
                  </div>
                </form>
              ) : (
                <form action={externalAction} className="flex flex-col gap-6">
                  <input type="hidden" name="allocations" value={JSON.stringify(allocations)} />
                  <input type="hidden" name="method" value={method} />
                  
                  {method === 'card' && (
                    <input type="hidden" name="reference_number" value={`Card ending ${cardNumber.slice(-4)}`} />
                  )}

                  {/* Grouped payment method selector */}
                  <div className="flex flex-col gap-5">
                    {PAYMENT_GROUPS.map(group => (
                      <div key={group.group} className="flex flex-col gap-2.5">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-500 pl-1">
                          {group.group}
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          {group.methods.map(m => {
                            const active = method === m.value
                            const iconColor = m.isLogo ? undefined : colorFor(m.label)

                            return (
                              <button
                                key={m.value}
                                type="button"
                                onClick={() => setMethod(m.value)}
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
                                <span className={`text-[13px] font-semibold ${active ? 'text-slate-900 dark:text-white' : 'text-slate-600 dark:text-neutral-400'}`}>
                                  {m.label}
                                </span>
                                {active && (
                                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="ml-auto text-slate-900 dark:text-white flex-shrink-0"><polyline points="20 6 9 17 4 12"/></svg>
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
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-500">Card number</label>
                        <input
                          type="text" inputMode="numeric" maxLength={19} value={cardNumber}
                          onChange={e => setCardNumber(e.target.value.replace(/[^\d\s]/g, ''))}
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
                            onChange={e => setCardExpiry(e.target.value)}
                            placeholder="MM/YY"
                            className="px-4 py-3.5 rounded-xl bg-white dark:bg-white/[0.05] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 font-mono transition-all"
                            style={{ fontSize: 16 }}
                          />
                        </div>
                        <div className="flex flex-col gap-2">
                          <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-500">CVV</label>
                          <input
                            type="text" inputMode="numeric" maxLength={4} value={cardCvv}
                            onChange={e => setCardCvv(e.target.value)}
                            placeholder="123"
                            className="px-4 py-3.5 rounded-xl bg-white dark:bg-white/[0.05] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 font-mono transition-all"
                            style={{ fontSize: 16 }}
                          />
                        </div>
                      </div>
                      <div className="flex flex-col gap-2">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-500">Name on card</label>
                        <input
                          type="text" value={cardName}
                          onChange={e => setCardName(e.target.value)}
                          placeholder="Juan Dela Cruz"
                          className="px-4 py-3.5 rounded-xl bg-white dark:bg-white/[0.05] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 transition-all"
                          style={{ fontSize: 16 }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Reference number for e-wallet / bank transfer / check */}
                  {currentMethodConfig?.needsRef && (
                    <div className="flex flex-col gap-2">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-500 pl-1">Reference / Receipt No.</label>
                      <input
                        type="text" name="reference_number" value={reference}
                        onChange={e => setReference(e.target.value)}
                        placeholder={method === 'check' ? "Check No." : "Transaction reference no."}
                        className="px-4 py-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 transition-all"
                        style={{ fontSize: 16 }}
                      />
                    </div>
                  )}

                  {externalState?.error && (
                    <p className="text-[13px] font-medium text-[#A23B2E] dark:text-[#F0897A] bg-[#A23B2E]/5 p-3 rounded-lg border border-[#A23B2E]/20">⚠ {externalState.error}</p>
                  )}

                  <div className="mt-2">
                    <p className="text-[12px] text-slate-500 dark:text-neutral-500 leading-relaxed mb-4 text-center sm:text-left px-2">
                      This single payment will be recorded against each loan due this month. Keep your receipt handy for manual verification.
                    </p>
                    <SubmitBtn
                      label="Record payment"
                      accent={accent}
                      disabled={
                        (currentMethodConfig?.needsRef && !reference.trim()) ||
                        (method === 'card' && (!cardNumber || !cardExpiry || !cardCvv || !cardName))
                      }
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