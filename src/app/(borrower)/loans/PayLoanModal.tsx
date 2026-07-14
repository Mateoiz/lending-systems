// src/app/(borrower)/loans/PayLoanModal.tsx
'use client'

import { useState, useActionState } from 'react'
import { useFormStatus } from 'react-dom'
import { payLoanFromWallet } from '@/app/(borrower)/wallet/actions'
import { recordExternalPayment } from '@/app/actions/loans'
import { LogoBadge, colorFor } from '@/lib/payment-catalog'

type Loan = {
  id: string
  principal_amount: number
  monthly_amortization: number
  status: string
}

// Map the external methods to catalog visual elements or fallback SVG icons
const EXT_METHODS = [
  { value: 'gcash', label: 'GCash', isLogo: true },
  { value: 'maya', label: 'Maya', isLogo: true },
  { 
    value: 'bank_transfer', label: 'Bank', isLogo: false, 
    icon: <path strokeLinecap="round" strokeLinejoin="round" d="M3 21h18M3 10h18M5 6l7-3 7 3M4 10v11m16-11v11M8 14v3m4-3v3m4-3v3" /> 
  },
  { 
    value: 'cash', label: 'Cash', isLogo: false, 
    icon: <><rect x="2" y="6" width="20" height="12" rx="2" strokeLinecap="round" strokeLinejoin="round"/><circle cx="12" cy="12" r="2" strokeLinecap="round" strokeLinejoin="round"/><path strokeLinecap="round" strokeLinejoin="round" d="M6 12h.01M18 12h.01"/></> 
  },
  { 
    value: 'check', label: 'Check', isLogo: false, 
    icon: <><rect x="3" y="5" width="18" height="14" rx="2" strokeLinecap="round" strokeLinejoin="round"/><path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M7 15h4m4 0h2"/></> 
  },
]

function SubmitBtn({ label, accent }: { label: string; accent: string }) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full py-3.5 rounded-xl text-[14px] font-extrabold transition-all hover:brightness-105 active:scale-[0.98] disabled:opacity-50"
      style={{ background: accent, color: '#0a0f18' }}
    >
      {pending ? 'Processing…' : label}
    </button>
  )
}

export default function PayLoanModal({
  loan, walletBalance, accent,
}: {
  loan: Loan
  walletBalance: number
  accent: string
}) {
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<'wallet' | 'external'>('wallet')
  const [amount, setAmount] = useState(loan.monthly_amortization)
  const [method, setMethod] = useState('gcash')
  const [reference, setReference] = useState('')

  const [walletState, walletAction] = useActionState(payLoanFromWallet, null)
  const [externalState, externalAction] = useActionState(recordExternalPayment, null)

  const state = tab === 'wallet' ? walletState : externalState
  const done = state?.success

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-[10px] font-bold uppercase tracking-[0.15em] px-3 py-1.5 rounded-full transition-all hover:opacity-80"
        style={{ background: `${accent}22`, color: accent, border: `1px solid ${accent}44` }}
      >
        Pay now
      </button>
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center px-4 pb-4 sm:pb-0">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setOpen(false)} />
      <div className="relative w-full max-w-md rounded-2xl p-6 flex flex-col gap-6 shadow-2xl bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.1]">

        {/* Header */}
        <div className="flex items-center justify-between">
          <h3 className="text-[16px] font-bold text-slate-900 dark:text-white">Pay Loan</h3>
          <button type="button" onClick={() => setOpen(false)} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/10 transition-colors">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>

        {done ? (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <div className="w-14 h-14 rounded-full flex items-center justify-center bg-emerald-500/10 border border-emerald-500/25">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
            </div>
            <p className="text-[16px] font-bold text-slate-900 dark:text-white">Payment recorded</p>
            <p className="text-[13px] text-slate-500 dark:text-neutral-400">
              {tab === 'wallet' ? 'Your loan balance has been updated.' : 'Your payment is on file for this loan.'}
            </p>
            <button type="button" onClick={() => setOpen(false)} className="mt-4 px-8 py-3 rounded-xl text-[13px] font-bold bg-slate-100 dark:bg-white/[0.08] text-slate-700 dark:text-neutral-200 hover:bg-slate-200 dark:hover:bg-white/[0.12] transition-colors">
              Done
            </button>
          </div>
        ) : (
          <>
            {/* High-Contrast Segmented Tabs */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.05]">
              <button 
                type="button" 
                onClick={() => setTab('wallet')} 
                className={`py-2 rounded-lg text-[12px] font-bold transition-all ${
                  tab === 'wallet' ? 'bg-white dark:bg-white/10 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                }`}
              >
                From Wallet
              </button>
              <button 
                type="button" 
                onClick={() => setTab('external')} 
                className={`py-2 rounded-lg text-[12px] font-bold transition-all ${
                  tab === 'external' ? 'bg-white dark:bg-white/10 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                }`}
              >
                Bank / E-wallet
              </button>
            </div>

            {tab === 'wallet' ? (
              <form action={walletAction} className="flex flex-col gap-5">
                <div className="flex items-center justify-between px-5 py-4 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.08]">
                  <span className="text-[13px] font-medium text-slate-500">Wallet balance</span>
                  <span className="font-mono text-[15px] font-bold text-slate-900 dark:text-white">
                    ₱{walletBalance.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                  </span>
                </div>
                
                <input type="hidden" name="loan_id" value={loan.id} />
                <input type="hidden" name="amount" value={amount} />
                
                {walletState?.error && <p className="text-[13px] font-medium text-[#A23B2E] dark:text-[#F0897A] bg-[#A23B2E]/5 p-3 rounded-lg border border-[#A23B2E]/20">⚠ {walletState.error}</p>}
                
                <SubmitBtn label={`Pay ₱${amount.toLocaleString('en-PH', { minimumFractionDigits: 2 })} from wallet`} accent={accent} />
                
                {walletBalance < amount && (
                  <p className="text-[12px] text-amber-600 dark:text-amber-400 text-center px-2 leading-relaxed">
                    Insufficient wallet balance — top up or use the Bank / E-wallet tab to record an external payment.
                  </p>
                )}
              </form>
            ) : (
              <form action={externalAction} className="flex flex-col gap-5">
                <input type="hidden" name="loan_id" value={loan.id} />
                <input type="hidden" name="method" value={method} />

                {/* Amount Input */}
                <div className="flex flex-col gap-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-500">Amount</label>
                  <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.08] focus-within:border-slate-400 focus-within:ring-2 focus-within:ring-slate-400/20 transition-all">
                    <span className="text-[16px] font-bold text-slate-400">₱</span>
                    <input
                      type="number" name="amount" min={1} step={0.01} value={amount}
                      onChange={e => setAmount(Number(e.target.value))}
                      className="flex-1 bg-transparent outline-none font-mono text-lg font-semibold text-slate-900 dark:text-white"
                      style={{ fontSize: 16 }}
                    />
                  </div>
                </div>

                {/* Payment Method Selector Grid */}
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
                          onClick={() => setMethod(m.value)}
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
                              className="w-[26px] h-[26px] rounded-lg flex items-center justify-center flex-shrink-0"
                              style={{ background: `${iconColor}1c`, color: iconColor }}
                            >
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                {m.icon}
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

                {/* Reference Number Input */}
                <div className="flex flex-col gap-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-500">Reference / Receipt No.</label>
                  <input
                    type="text" name="reference_number" value={reference}
                    onChange={e => setReference(e.target.value)}
                    placeholder={['cash', 'check'].includes(method) ? "Receipt or Check No." : "Transaction reference no."}
                    className="px-4 py-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400 transition-all"
                    style={{ fontSize: 16 }}
                  />
                </div>

                {externalState?.error && <p className="text-[13px] font-medium text-[#A23B2E] dark:text-[#F0897A] bg-[#A23B2E]/5 p-3 rounded-lg border border-[#A23B2E]/20">⚠ {externalState.error}</p>}
                
                <p className="text-[11px] text-slate-500 dark:text-neutral-500 leading-relaxed">
                  Record a payment you already made outside the app. Keep your receipt in case it needs to be manually verified by your loan officer.
                </p>
                
                <SubmitBtn label="Record payment" accent={accent} />
              </form>
            )}
          </>
        )}
      </div>
    </div>
  )
}