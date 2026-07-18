// src/app/(borrower)/loans/PayLoanModal.tsx
'use client'

import { useState, useActionState, useEffect, useCallback } from 'react'
import { useFormStatus } from 'react-dom'
import { useRouter } from 'next/navigation'
import { payLoanFromWallet } from '@/app/(borrower)/wallet/actions'
import { recordExternalPayment } from '@/app/actions/loans'
import { LogoBadge, colorFor } from '@/lib/payment-catalog'

// ─── Types ────────────────────────────────────────────────────────────────────
type Loan = {
  id: string
  principal_amount: number
  monthly_amortization: number
  status: string
}

// ─── Payment methods ──────────────────────────────────────────────────────────
// Cash intentionally omits needsRef — in-person payments don't require a reference
const EXT_METHODS = [
  { value: 'gcash',         label: 'GCash',    isLogo: true,  needsRef: true  },
  { value: 'maya',          label: 'Maya',     isLogo: true,  needsRef: true  },
  {
    value: 'bank_transfer', label: 'Bank',     isLogo: false, needsRef: true,
    icon: <path strokeLinecap="round" strokeLinejoin="round" d="M3 21h18M3 10h18M5 6l7-3 7 3M4 10v11m16-11v11M8 14v3m4-3v3m4-3v3" />,
  },
  {
    value: 'cash',          label: 'Cash',     isLogo: false, needsRef: false,
    icon: <><rect x="2" y="6" width="20" height="12" rx="2" strokeLinecap="round" strokeLinejoin="round"/><circle cx="12" cy="12" r="2" strokeLinecap="round" strokeLinejoin="round"/><path strokeLinecap="round" strokeLinejoin="round" d="M6 12h.01M18 12h.01"/></>,
  },
  {
    value: 'check',         label: 'Check',    isLogo: false, needsRef: true,
    icon: <><rect x="3" y="5" width="18" height="14" rx="2" strokeLinecap="round" strokeLinejoin="round"/><path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M7 15h4m4 0h2"/></>,
  },
] as const

type ExtMethod = typeof EXT_METHODS[number]

// ─── Submit button ────────────────────────────────────────────────────────────
function SubmitBtn({ label, accent, disabled }: { label: string; accent: string; disabled?: boolean }) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending || disabled}
      className="w-full py-3.5 rounded-xl text-[14px] font-extrabold transition-all hover:brightness-105 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
      style={{ background: accent, color: '#0a0f18' }}
    >
      {pending ? (
        <>
          <svg className="animate-spin" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
            <circle cx="12" cy="12" r="9" strokeOpacity="0.25" />
            <path d="M21 12a9 9 0 0 0-9-9" strokeLinecap="round" />
          </svg>
          Processing…
        </>
      ) : label}
    </button>
  )
}

// ─── Main modal ───────────────────────────────────────────────────────────────
export default function PayLoanModal({
  loan,
  walletBalance,
  accent,
}: {
  loan: Loan
  walletBalance: number
  accent: string
}) {
  const router = useRouter()

  const [open, setOpen]           = useState(false)
  const [tab, setTab]             = useState<'wallet' | 'external'>('wallet')
  const [confirmed, setConfirmed] = useState(false)
  const [method, setMethod]       = useState<string>('gcash')
  const [amount, setAmount]       = useState(loan.monthly_amortization)
  const [amountStr, setAmountStr] = useState(loan.monthly_amortization.toString())
  const [reference, setReference] = useState('')

  // Separate action state so they never bleed into each other
  const [walletState,   walletAction]   = useActionState(payLoanFromWallet,    null)
  const [externalState, externalAction] = useActionState(recordExternalPayment, null)

  const walletDone   = walletState?.success   === true
  const externalDone = externalState?.success === true
  const anyDone      = walletDone || externalDone

  const currentMethod = EXT_METHODS.find(m => m.value === method) as ExtMethod | undefined

  const insufficientFunds = walletBalance < amount
  const amountValid       = amount > 0 && Number.isFinite(amount)
  const refValid          = !currentMethod?.needsRef || reference.trim().length > 0
  const externalSubmitDisabled = !amountValid || !refValid

  // Refresh server component data after payment
  useEffect(() => {
    if (anyDone) router.refresh()
  }, [anyDone, router])

  const openModal = useCallback(() => {
    setTab('wallet')
    setConfirmed(false)
    setMethod('gcash')
    setAmount(loan.monthly_amortization)
    setAmountStr(loan.monthly_amortization.toString())
    setReference('')
    setOpen(true)
  }, [loan.monthly_amortization])

  const closeModal = useCallback(() => {
    setOpen(false)
    setTimeout(() => setConfirmed(false), 300)
  }, [])

  // Escape key to close
  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') closeModal() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, closeModal])

  // ── Trigger button ─────────────────────────────────────────────────────────
  if (!open) {
    return (
      <button
        type="button"
        onClick={openModal}
        className="text-[10px] font-bold uppercase tracking-[0.15em] px-3 py-1.5 rounded-full transition-all hover:opacity-80 active:scale-[0.97]"
        style={{ background: `${accent}22`, color: accent, border: `1px solid ${accent}44` }}
      >
        Pay now
      </button>
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center px-0 sm:px-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={closeModal}
        aria-hidden="true"
      />

      <div className="relative w-full max-w-md rounded-t-[2rem] rounded-b-none sm:rounded-2xl p-6 flex flex-col gap-5 shadow-2xl bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.1] max-h-[90dvh] overflow-y-auto pb-[max(env(safe-area-inset-bottom),24px)]">

        {/* Mobile drag handle */}
        <div className="absolute top-3 left-1/2 -translate-x-1/2 w-12 h-1.5 rounded-full bg-slate-200 dark:bg-white/20 sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between pt-4 sm:pt-0">
          <div>
            <h3 className="text-[16px] font-bold text-slate-900 dark:text-white">Pay Loan</h3>
            <p className="text-[12px] text-slate-400 dark:text-neutral-500 mt-0.5 font-mono">
              ₱{loan.principal_amount.toLocaleString('en-PH')} principal
            </p>
          </div>
          <button
            type="button"
            onClick={closeModal}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/10 transition-colors"
            aria-label="Close"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        {/* ── Success ── */}
        {anyDone ? (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <div className="w-14 h-14 rounded-full flex items-center justify-center bg-emerald-500/10 border border-emerald-500/25">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
            </div>
            <p className="text-[16px] font-bold text-slate-900 dark:text-white">Payment recorded</p>
            <p className="text-[13px] text-slate-500 dark:text-neutral-400 leading-relaxed max-w-[240px] mx-auto">
              {walletDone
                ? 'Your loan balance has been updated and wallet debited.'
                : 'Your payment is on file and pending officer verification.'}
            </p>
            <button
              type="button"
              onClick={closeModal}
              className="mt-4 px-8 py-3 rounded-xl text-[13px] font-bold bg-slate-100 dark:bg-white/[0.08] text-slate-700 dark:text-neutral-200 hover:bg-slate-200 dark:hover:bg-white/[0.12] transition-colors"
            >
              Done
            </button>
          </div>

        ) : (
          <>
            {/* Tabs */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.05]">
              {(['wallet', 'external'] as const).map(t => (
                <button
                  key={t}
                  type="button"
                  onClick={() => { setTab(t); setConfirmed(false) }}
                  className={`py-2 rounded-lg text-[12px] font-bold transition-all ${
                    tab === t
                      ? 'bg-white dark:bg-white/10 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                  }`}
                >
                  {t === 'wallet' ? 'From Wallet' : 'Bank / E-wallet'}
                </button>
              ))}
            </div>

            {/* ── Wallet tab ── */}
            {tab === 'wallet' && (
              <form action={walletAction} className="flex flex-col gap-4">
                <input type="hidden" name="loan_id" value={loan.id} />
                <input type="hidden" name="amount"  value={loan.monthly_amortization} />

                {/* Balance */}
                <div className={`flex items-center justify-between px-5 py-4 rounded-xl border ${
                  insufficientFunds
                    ? 'bg-[#A23B2E]/[0.05] border-[#A23B2E]/20'
                    : 'bg-slate-50 dark:bg-white/[0.03] border-slate-200 dark:border-white/[0.08]'
                }`}>
                  <span className="text-[13px] font-medium text-slate-500 dark:text-neutral-400">Wallet balance</span>
                  <span className="font-mono text-[15px] font-bold text-slate-900 dark:text-white tabular-nums">
                    ₱{walletBalance.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                  </span>
                </div>

                {!insufficientFunds && (
                  <div className="flex items-center justify-between px-1 text-[13px]">
                    <span className="text-slate-400 dark:text-neutral-500">Balance after</span>
                    <span className="font-mono font-semibold text-slate-600 dark:text-neutral-300 tabular-nums">
                      ₱{(walletBalance - loan.monthly_amortization).toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                )}

                {/* Error */}
                {walletState?.error && (
                  <p className="text-[13px] font-medium text-[#A23B2E] dark:text-[#F0897A] bg-[#A23B2E]/5 p-3 rounded-lg border border-[#A23B2E]/20 flex items-center gap-2">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                    {walletState.error}
                  </p>
                )}

                {insufficientFunds ? (
                  <div className="text-[12px] text-amber-600 dark:text-amber-400 text-center px-2 leading-relaxed bg-amber-500/10 py-4 rounded-xl border border-amber-500/20">
                    Insufficient balance — you&apos;re short{' '}
                    <strong>₱{(loan.monthly_amortization - walletBalance).toLocaleString('en-PH', { minimumFractionDigits: 2 })}</strong>.
                    <br/>Top up your wallet or use Bank / E-wallet instead.
                  </div>
                ) : !confirmed ? (
                  <div className="flex flex-col gap-3">
                    <div className="px-4 py-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.06] text-[13px] text-slate-600 dark:text-neutral-400 leading-relaxed">
                      This will deduct{' '}
                      <strong className="text-slate-900 dark:text-white">
                        ₱{loan.monthly_amortization.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                      </strong>{' '}
                      from your wallet immediately.
                    </div>
                    <button
                      type="button"
                      onClick={() => setConfirmed(true)}
                      className="w-full py-3.5 rounded-xl text-[14px] font-extrabold transition-all hover:brightness-105 active:scale-[0.98] flex items-center justify-center gap-2"
                      style={{ background: accent, color: '#0a0f18' }}
                    >
                      Confirm — Pay ₱{loan.monthly_amortization.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                    </button>
                  </div>
                ) : (
                  <SubmitBtn
                    label={`Pay ₱${loan.monthly_amortization.toLocaleString('en-PH', { minimumFractionDigits: 2 })} from wallet`}
                    accent={accent}
                  />
                )}
              </form>
            )}

            {/* ── External tab ── */}
            {tab === 'external' && (
              <form action={externalAction} className="flex flex-col gap-4">
                <input type="hidden" name="loan_id" value={loan.id} />
                <input type="hidden" name="method"  value={method} />

                {/* Amount input with validation */}
                <div className="flex flex-col gap-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-500">Amount (₱)</label>
                  <div className={`flex items-center gap-2 px-4 py-3 rounded-xl border transition-all focus-within:ring-2 focus-within:ring-slate-400/20 ${
                    !amountValid && amountStr.length > 0
                      ? 'bg-[#A23B2E]/[0.05] border-[#A23B2E]/30 focus-within:border-[#A23B2E]/50'
                      : 'bg-slate-50 dark:bg-white/[0.03] border-slate-200 dark:border-white/[0.08] focus-within:border-slate-400'
                  }`}>
                    <span className="text-[16px] font-bold text-slate-400">₱</span>
                    <input
                      type="number"
                      name="amount"
                      min={1}
                      max={loan.principal_amount * 2} // reasonable upper bound
                      step={0.01}
                      value={amountStr}
                      onChange={e => {
                        const raw = e.target.value
                        setAmountStr(raw)
                        const parsed = parseFloat(raw)
                        setAmount(Number.isFinite(parsed) && parsed > 0 ? parsed : 0)
                      }}
                      onBlur={() => {
                        // Normalize on blur
                        if (amount > 0) setAmountStr(amount.toFixed(2))
                      }}
                      className="flex-1 bg-transparent outline-none font-mono text-lg font-semibold text-slate-900 dark:text-white"
                      style={{ fontSize: 16 }}
                    />
                  </div>
                  {/* Quick-fill pill */}
                  {amount !== loan.monthly_amortization && (
                    <button
                      type="button"
                      onClick={() => { setAmount(loan.monthly_amortization); setAmountStr(loan.monthly_amortization.toFixed(2)) }}
                      className="self-start text-[11px] font-mono text-slate-400 dark:text-neutral-500 hover:text-slate-600 dark:hover:text-neutral-300 transition-colors underline underline-offset-2"
                    >
                      Reset to ₱{loan.monthly_amortization.toLocaleString('en-PH', { minimumFractionDigits: 2 })} (monthly amortization)
                    </button>
                  )}
                </div>

                {/* Payment method grid */}
                <div className="flex flex-col gap-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-500">Paid via</label>
                  <div className="grid grid-cols-5 gap-2">
                    {EXT_METHODS.map(m => {
                      const active = method === m.value
                      const iconColor = colorFor(m.label)
                      return (
                        <button
                          key={m.value}
                          type="button"
                          onClick={() => { setMethod(m.value); setReference('') }}
                          className={`flex flex-col items-center justify-center gap-2 py-3 rounded-xl transition-all border-2 ${
                            active
                              ? 'border-slate-900 dark:border-white bg-slate-50 dark:bg-white/10 shadow-sm'
                              : 'border-transparent bg-slate-50 dark:bg-white/[0.03] hover:border-slate-300 dark:hover:border-white/20'
                          }`}
                        >
                          {m.isLogo ? (
                            <LogoBadge label={m.label} size={26} />
                          ) : (
                            <div
                              className="w-[26px] h-[26px] rounded-lg flex items-center justify-center"
                              style={{ background: `${iconColor}1c`, color: iconColor }}
                            >
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                {'icon' in m ? m.icon : null}
                              </svg>
                            </div>
                          )}
                          <span className={`text-[10px] font-semibold ${active ? 'text-slate-900 dark:text-white' : 'text-slate-600 dark:text-neutral-400'}`}>
                            {m.label}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Reference number — only shown when required by method */}
                {currentMethod?.needsRef && (
                  <div className="flex flex-col gap-2">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-500">
                      Reference / Receipt No.
                      <span className="text-red-400 ml-0.5">*</span>
                    </label>
                    <input
                      type="text"
                      name="reference_number"
                      value={reference}
                      onChange={e => setReference(e.target.value)}
                      placeholder={method === 'check' ? 'Check No.' : 'Transaction reference no.'}
                      className="px-4 py-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 transition-all"
                      style={{ fontSize: 16 }}
                    />
                  </div>
                )}

                {/* Cash — no reference needed, show a note instead */}
                {method === 'cash' && (
                  <p className="text-[12px] text-slate-400 dark:text-neutral-500 px-1 leading-relaxed">
                    Cash payments are recorded by your loan officer. Present this record at the branch.
                  </p>
                )}

                {/* Error */}
                {externalState?.error && (
                  <p className="text-[13px] font-medium text-[#A23B2E] dark:text-[#F0897A] bg-[#A23B2E]/5 p-3 rounded-lg border border-[#A23B2E]/20 flex items-center gap-2">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                    {externalState.error}
                  </p>
                )}

                <p className="text-[11px] text-slate-500 dark:text-neutral-500 leading-relaxed px-1">
                  Record a payment you already made outside the app. Keep your receipt in case it needs to be manually verified.
                </p>

                <SubmitBtn
                  label="Record payment"
                  accent={accent}
                  disabled={externalSubmitDisabled}
                />
              </form>
            )}
          </>
        )}
      </div>
    </div>
  )
}