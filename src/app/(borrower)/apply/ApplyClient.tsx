// src/app/(borrower)/apply/ApplyClient.tsx
'use client'

import { useState, useRef, useEffect, useActionState } from 'react'
import { useRouter } from 'next/navigation'
import { submitLoan } from '@/app/actions/loans'
import { Fraunces, JetBrains_Mono } from 'next/font/google'
import { METHOD_LABELS, arrivalTime, WalletIcon, MethodBadge } from '@/lib/payment-catalog'
import { getTier, calcAmortization, INTEREST_RATE, TERMS, PURPOSES, Phase, PayoutMethod, NewPayoutFormState } from './apply-utils'
import { PayoutOption, NewPayoutForm } from './components/Payoutcontrols'
import { LoanSummaryCard, TransactionOverlay } from './components/LoanSummaryCard'

const fraunces = Fraunces({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-display' })
const mono     = JetBrains_Mono({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-mono' })

interface Props {
  firstName: string; creditLimit: number; available: number; outstanding: number; payoutMethods: PayoutMethod[]
}

export default function ApplyClient({
  firstName = 'Borrower', creditLimit = 0, available = 0, outstanding = 0, payoutMethods = [],
}: Partial<Props>) {
  const router = useRouter()
  const tier = getTier(creditLimit)

  const [state, formAction] = useActionState(submitLoan, null)
  const [amount, setAmount] = useState(() => available <= 0 ? 0 : Math.min(5000, Math.max(500, available)))
  const [termIdx, setTermIdx] = useState(1)
  const [purpose, setPurpose] = useState('')
  const [phase, setPhase] = useState<Phase>('idle')
  const formRef = useRef<HTMLFormElement>(null)

  const [selectedPayout, setSelectedPayout] = useState<string>('wallet')
  const [addingNew, setAddingNew] = useState(false)
  const [newMethod, setNewMethod] = useState<NewPayoutFormState>({
    method_type: 'gcash', label: '', bank_name: '', account_name: '', account_number: '',
  })

  const selectedTerm  = TERMS[termIdx]
  const monthly       = calcAmortization(amount, INTEREST_RATE, selectedTerm.months)
  const totalRepay    = monthly * selectedTerm.months
  const totalInterest = totalRepay - amount
  const utilAfter     = creditLimit > 0 ? Math.min(100, Math.round(((outstanding + amount) / creditLimit) * 100)) : 0

  const payoutReady = selectedPayout !== 'new' || Boolean(
    newMethod.account_name && newMethod.account_number && (newMethod.method_type !== 'bank_transfer' || newMethod.bank_name)
  )
  const canApply = available > 0 && amount >= 500 && amount <= available && payoutReady

  const selectedPayoutLabel = selectedPayout === 'wallet' ? 'Lend IT Be Wallet'
    : selectedPayout === 'new' ? (newMethod.label || METHOD_LABELS[newMethod.method_type])
    : (payoutMethods.find(m => m.id === selectedPayout)?.label ?? METHOD_LABELS[payoutMethods.find(m => m.id === selectedPayout)?.method_type ?? ''] ?? 'your account')

  // Reset phase when mounting/navigating back
  useEffect(() => { setPhase('idle') }, [])

  useEffect(() => { if (amount > available && available > 0) setAmount(available) }, [available, amount])
  useEffect(() => {
    if (!state) return
    if (state.error) { setPhase('idle'); return }
    if (state.success) {
      setPhase('processing')
      const toSuccess = setTimeout(() => setPhase('success'), 1100)
      const toRedirect = setTimeout(() => router.push('/home'), 2600)
      return () => { clearTimeout(toSuccess); clearTimeout(toRedirect) }
    }
  }, [state, router])

  const handleAmountBlur = () => {
    if (available <= 0) return
    if (isNaN(amount) || amount < 500) setAmount(Math.min(500, available))
    else if (amount > available) setAmount(available)
  }

  const pct = Math.max(0, Math.min(100, ((amount - 500) / Math.max(1, available - 500)) * 100))

  return (
    <div className={`${fraunces.variable} ${mono.variable} max-w-6xl mx-auto px-4 py-8 relative`}>
      <style>{`
        :root { 
          --track-fill: ${tier.accent}; 
          --track-glow: ${tier.glow};
          --track-bg: rgba(148, 163, 184, 0.25); 
          --thumb-bg: #ffffff; 
        }
        @media (prefers-color-scheme: dark) { 
          :root { 
            --track-bg: rgba(255, 255, 255, 0.08); 
            --thumb-bg: #0b0f19; 
          } 
        }
        
        .loan-slider { 
          -webkit-appearance: none; 
          appearance: none; 
          height: 16px; 
          border-radius: 999px; 
          outline: none; 
          padding: 2px;
          background: linear-gradient(
            to right, 
            var(--track-fill) 0%, 
            var(--track-fill) var(--track-pct), 
            var(--track-bg) var(--track-pct), 
            var(--track-bg) 100%
          ); 
          border: 1px solid rgba(255, 255, 255, 0.15);
          box-shadow: inset 0 2px 6px rgba(0, 0, 0, 0.4), 0 0 25px var(--track-glow); 
          transition: background 0.08s ease-out, box-shadow 0.2s ease;
          cursor: pointer;
        }
        
        .loan-slider:hover {
          box-shadow: inset 0 2px 6px rgba(0, 0, 0, 0.4), 0 0 35px var(--track-fill);
        }

        .loan-slider::-webkit-slider-thumb { 
          -webkit-appearance: none; 
          appearance: none; 
          width: 34px; 
          height: 34px; 
          border-radius: 50%; 
          background: radial-gradient(
            circle at center, 
            var(--track-fill) 0%, 
            var(--track-fill) 26%, 
            var(--thumb-bg) 30%, 
            var(--thumb-bg) 100%
          );
          border: 4px solid var(--track-fill); 
          cursor: grab; 
          box-shadow: 0 0 20px var(--track-fill), 0 0 40px var(--track-glow), 0 4px 14px rgba(0,0,0,0.6); 
          transition: transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.15s ease; 
        }
        .loan-slider::-webkit-slider-thumb:hover { 
          transform: scale(1.2); 
          box-shadow: 0 0 30px var(--track-fill), 0 0 50px var(--track-fill), 0 6px 20px rgba(0,0,0,0.7);
        }
        .loan-slider::-webkit-slider-thumb:active { 
          cursor: grabbing;
          transform: scale(1.1); 
          box-shadow: 0 0 35px var(--track-fill), inset 0 0 6px rgba(0,0,0,0.6);
        }

        .loan-slider::-moz-range-thumb { 
          width: 34px; 
          height: 34px; 
          border-radius: 50%; 
          background: radial-gradient(
            circle at center, 
            var(--track-fill) 0%, 
            var(--track-fill) 26%, 
            var(--thumb-bg) 30%, 
            var(--thumb-bg) 100%
          );
          border: 4px solid var(--track-fill); 
          cursor: grab; 
          box-shadow: 0 0 20px var(--track-fill), 0 0 40px var(--track-glow), 0 4px 14px rgba(0,0,0,0.6); 
          transition: transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.15s ease; 
        }
        .loan-slider::-moz-range-thumb:hover { 
          transform: scale(1.2); 
          box-shadow: 0 0 30px var(--track-fill), 0 0 50px var(--track-fill), 0 6px 20px rgba(0,0,0,0.7);
        }
        .loan-slider::-moz-range-thumb:active { 
          cursor: grabbing;
          transform: scale(1.1); 
        }
      `}</style>

      <TransactionOverlay phase={phase} amount={amount} disbursementMethod={selectedPayoutLabel} tier={tier} />

      {/* Header Section */}
      <div className="mb-10 flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 dark:border-white/10 pb-6">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: tier.accent }} />
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-slate-500 dark:text-neutral-400 font-mono">
              Credit Facility · {tier.name} Tier
            </p>
          </div>
          <h1 className="text-4xl md:text-5xl font-semibold tracking-tight text-slate-900 dark:text-white" style={{ fontFamily: 'var(--font-display)' }}>
            Configure Loan
          </h1>
        </div>
        <div className="text-left md:text-right font-mono">
          <p className="text-xs text-slate-400 dark:text-neutral-500 uppercase tracking-wider">Available Credit Line</p>
          <p className="text-2xl font-bold text-slate-800 dark:text-neutral-200">
            ₱{available.toLocaleString('en-PH')}
          </p>
        </div>
      </div>

      {/* Exhausted Limit Warning */}
      {available <= 0 && (
        <div className="mb-8 rounded-2xl p-5 border border-rose-500/30 bg-rose-500/10 backdrop-blur-md flex items-center gap-4 text-rose-600 dark:text-rose-400">
          <div className="w-10 h-10 rounded-xl bg-rose-500/20 flex items-center justify-center flex-shrink-0">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          </div>
          <div>
            <p className="text-sm font-bold tracking-wide">Credit Line Exhausted</p>
            <p className="text-xs opacity-80 mt-0.5">Please settle your existing balances to replenish your borrowing capacity before initiating a new request.</p>
          </div>
        </div>
      )}

      {/* Error Feedback */}
      {state?.error && (
        <div className="mb-8 rounded-2xl p-4 border border-rose-500/30 bg-rose-500/10 flex items-center gap-3 text-sm text-rose-600 dark:text-rose-400 font-medium">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          {state.error}
        </div>
      )}

      <form ref={formRef} action={formAction}>
        <input type="hidden" name="amount" value={amount} />
        <input type="hidden" name="term" value={selectedTerm.months} />
        <input type="hidden" name="purpose" value={purpose} />
        <input type="hidden" name="payoutMethodId" value={selectedPayout} />
        {selectedPayout === 'new' && <input type="hidden" name="newPayout" value={JSON.stringify(newMethod)} />}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Main Controls Column (Left) */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            
            {/* Step 01: Amount */}
            <div className="group rounded-3xl p-7 border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#12151f]/60 shadow-xl backdrop-blur-sm transition-all hover:border-slate-300 dark:hover:border-white/15">
              <div className="flex items-center justify-between mb-6">
                <span className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400 dark:text-neutral-500 font-mono">
                  01 · Borrowing Principal
                </span>
                <span className="text-xs font-mono px-2.5 py-1 rounded-full bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-neutral-400">
                  Step 1 of 4
                </span>
              </div>

              {/* Terminal Dial Amount Input */}
              <div className="flex items-baseline gap-2 mb-8 p-5 rounded-2xl bg-slate-50 dark:bg-black/40 border border-slate-200/60 dark:border-white/10 shadow-inner">
                <span className="text-3xl font-normal text-slate-400 dark:text-neutral-500 font-mono" aria-label="Philippine Peso">₱</span>
                <input 
                  type="number" 
                  aria-label="Loan Amount"
                  min={500} 
                  max={available} 
                  step={100} 
                  value={amount || ''} 
                  disabled={available <= 0} 
                  onChange={e => setAmount(Number(e.target.value))} 
                  onBlur={handleAmountBlur}
                  className="flex-1 bg-transparent border-none outline-none font-mono text-5xl sm:text-6xl font-black text-slate-900 dark:text-white tabular-nums w-full disabled:opacity-40 tracking-tight" 
                />
              </div>

              {/* Precision Slide-Rule & Ruler Ticks */}
              <div className="relative my-6 px-1">
                <div className="flex justify-between px-2 mb-2.5 pointer-events-none select-none">
                  {[0, 25, 50, 75, 100].map((tick) => {
                    const isPassed = pct >= tick
                    return (
                      <div key={tick} className="flex flex-col items-center gap-1.5 transition-all duration-200">
                        <div 
                          className={`w-0.5 h-3 rounded-full transition-all duration-300 ${
                            isPassed ? 'scale-y-125' : 'bg-slate-300 dark:bg-white/20'
                          }`}
                          style={isPassed ? { backgroundColor: tier.accent, boxShadow: `0 0 10px ${tier.accent}` } : {}}
                        />
                        <span 
                          className={`text-[11px] font-mono font-bold tracking-tighter transition-colors duration-200 ${
                            isPassed ? 'text-slate-900 dark:text-white font-extrabold' : 'text-slate-400 dark:text-neutral-600'
                          }`}
                          style={isPassed ? { color: tier.accent } : {}}
                        >
                          {tick}%
                        </span>
                      </div>
                    )
                  })}
                </div>

                {/* High-Visibility Slider Track */}
                <div className="relative py-3 flex items-center">
                  <input 
                    type="range" 
                    aria-label="Select Loan Amount Percentage"
                    aria-valuemin={500}
                    aria-valuemax={Math.max(500, available)}
                    aria-valuenow={amount}
                    min={500} 
                    max={Math.max(500, available)} 
                    step={100} 
                    value={amount} 
                    disabled={available <= 0} 
                    onChange={e => setAmount(Number(e.target.value))} 
                    className="loan-slider w-full disabled:opacity-40 relative z-10" 
                    style={{ '--track-pct': `${pct}%` } as React.CSSProperties} 
                  />
                </div>

                {/* Track Bounds Readout */}
                <div className="flex justify-between text-xs font-mono text-slate-400 dark:text-neutral-500 mt-2 px-1">
                  <span className="flex items-center gap-1.5 font-medium">
                    <span className="inline-block w-2 h-2 rounded-full bg-slate-400 dark:bg-neutral-600" />
                    Min: ₱500
                  </span>
                  <span className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-neutral-300">
                    Max: ₱{available.toLocaleString('en-PH')}
                    <span className="inline-block w-2 h-2 rounded-full shadow-sm" style={{ background: tier.accent }} />
                  </span>
                </div>
              </div>

              {/* Preset Fraction Pills */}
              <div className="grid grid-cols-4 gap-3 mt-8 pt-6 border-t border-slate-100 dark:border-white/5 font-mono">
                {[0.25, 0.5, 0.75, 1].map(fraction => {
                  const preset = Math.max(500, Math.floor((available * fraction) / 100) * 100)
                  if (preset > available && available > 0) return null
                  const active = amount === preset
                  return (
                    <button 
                      key={fraction} 
                      type="button" 
                      onClick={() => setAmount(preset)} 
                      disabled={available <= 0} 
                      className={`py-3 px-3 rounded-xl text-xs font-bold transition-all duration-200 disabled:opacity-40 border flex flex-col items-center justify-center gap-1 ${
                        active 
                          ? 'border-slate-900 dark:border-white bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-lg scale-[1.03] ring-2 ring-slate-900/20 dark:ring-white/20' 
                          : 'border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 hover:border-slate-300 dark:hover:border-white/20'
                      }`}
                    >
                      <span className="opacity-60 text-[10px] uppercase tracking-wider">{fraction === 1 ? 'Max Line' : `${fraction * 100}%`}</span>
                      <span className="text-sm font-extrabold">₱{preset.toLocaleString('en-PH')}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Step 02: Term Duration */}
            <div className="rounded-3xl p-7 border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#12151f]/60 shadow-xl backdrop-blur-sm">
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400 dark:text-neutral-500 font-mono block mb-6">
                02 · Repayment Horizon
              </span>
              
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {TERMS.map((t, i) => {
                  const mo = calcAmortization(amount, INTEREST_RATE, t.months)
                  const selected = termIdx === i
                  return (
                    <button 
                      key={t.months} 
                      type="button" 
                      onClick={() => setTermIdx(i)} 
                      disabled={available <= 0} 
                      className={`relative flex flex-col items-start p-4 rounded-2xl transition-all text-left disabled:opacity-40 border ${
                        selected 
                          ? 'border-slate-900 dark:border-white bg-slate-900 dark:bg-white/10 text-white shadow-lg scale-[1.02] ring-1 ring-slate-900 dark:ring-white' 
                          : 'border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-white/[0.02] hover:border-slate-300 dark:hover:border-white/20 text-slate-900 dark:text-white'
                      }`}
                    >
                      <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full font-mono mb-3 ${
                        selected 
                          ? 'bg-white/20 text-white' 
                          : 'bg-slate-200/70 dark:bg-white/10 text-slate-600 dark:text-neutral-400'
                      }`}>
                        {t.badge}
                      </span>
                      
                      <span className="text-xl font-bold tracking-tight mb-1" style={{ fontFamily: 'var(--font-display)' }}>
                        {t.label}
                      </span>
                      
                      <span className={`font-mono text-xs mt-auto pt-2 border-t w-full flex justify-between items-baseline ${
                        selected ? 'border-white/15 text-slate-200 dark:text-slate-300' : 'border-slate-200/60 dark:border-white/5 text-slate-500 dark:text-neutral-400'
                      }`}>
                        <span>Monthly</span>
                        <span className="font-bold text-sm">₱{mo.toLocaleString('en-PH', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                      </span>
                    </button>
                  )
                })}
              </div>
              <p className="text-xs text-slate-400 dark:text-neutral-500 mt-4 font-mono flex items-center gap-1.5">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
                Calculated at 3.00% monthly interest on diminishing balance.
              </p>
            </div>

            {/* Step 03: Payout Method */}
            <div className="rounded-3xl p-7 border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#12151f]/60 shadow-xl backdrop-blur-sm">
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400 dark:text-neutral-500 font-mono block mb-6">
                03 · Destination Account
              </span>
              
              <div className="flex flex-col gap-3">
                <PayoutOption 
                  active={selectedPayout === 'wallet'} 
                  onClick={() => { setSelectedPayout('wallet'); setAddingNew(false) }} 
                  icon={<WalletIcon />} 
                  iconBg="#146B5C20" 
                  iconColor="#146B5C" 
                  title="Lend IT Be Wallet" 
                  subtitle="Instant Transfer · Zero Fees · Recommended" 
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
                    className={`flex items-center justify-center gap-3 p-4 rounded-xl border border-dashed transition-all ${
                      selectedPayout === 'new' 
                        ? 'border-slate-900 dark:border-white text-slate-900 dark:text-white bg-slate-50 dark:bg-white/5 font-semibold' 
                        : 'border-slate-300 dark:border-white/20 text-slate-500 dark:text-neutral-400 hover:border-slate-400 hover:text-slate-800 dark:hover:text-neutral-200'
                    }`}
                  >
                    <span className="w-6 h-6 rounded-full bg-slate-200 dark:bg-white/10 flex items-center justify-center text-sm font-bold">+</span> 
                    <span>Link New Bank Account or E-Wallet</span>
                  </button>
                ) : (
                  <NewPayoutForm 
                    newMethod={newMethod} 
                    setNewMethod={setNewMethod} 
                    onCancel={() => { setAddingNew(false); setSelectedPayout('wallet') }} 
                  />
                )}
              </div>
            </div>

            {/* Step 04: Purpose (Optional) */}
            <div className="rounded-3xl p-7 border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#12151f]/60 shadow-xl backdrop-blur-sm">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400 dark:text-neutral-500 font-mono">
                  04 · Stated Purpose
                </span>
                <span className="text-[11px] text-slate-400 italic">Optional</span>
              </div>
              
              <div className="flex flex-wrap gap-2">
                {PURPOSES.map(p => {
                  const active = purpose === p
                  return (
                    <button 
                      key={p} 
                      type="button" 
                      onClick={() => setPurpose(active ? '' : p)} 
                      className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all border ${
                        active 
                          ? 'border-slate-900 dark:border-white bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-sm scale-105' 
                          : 'border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-white/[0.02] hover:bg-slate-100 dark:hover:bg-white/5 text-slate-600 dark:text-neutral-300'
                      }`}
                    >
                      {p}
                    </button>
                  )
                })}
              </div>
            </div>

          </div>

          {/* Sticky Summary Column (Right) */}
          <div className="lg:col-span-5">
            <LoanSummaryCard
              tier={tier} 
              amount={amount} 
              selectedTermMonths={selectedTerm.months}
              selectedPayoutLabel={selectedPayoutLabel} 
              monthly={monthly} 
              totalRepay={totalRepay}
              totalInterest={totalInterest} 
              utilAfter={utilAfter} 
              canApply={canApply}
            />
          </div>

        </div>
      </form>
    </div>
  )
}