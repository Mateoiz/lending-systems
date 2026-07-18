// src/app/(borrower)/apply/components/LoanSummaryCard.tsx
'use client'

import { useFormStatus } from 'react-dom'
import { Phase, TIERS } from '../apply-utils'

function SubmitButton({ canApply, monthly, months, accent }: { canApply: boolean; monthly: number; months: number; accent: string }) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={!canApply || pending}
      className="relative w-full py-4 rounded-xl text-[14px] font-black tracking-wide uppercase transition-all duration-300 hover:brightness-110 hover:shadow-[0_8px_25px_rgba(0,0,0,0.3)] active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none overflow-hidden group"
      style={{ background: accent, color: '#080c14' }}
    >
      <span className="relative z-10 font-mono">
        {pending 
          ? 'Authorizing Transfer…' 
          : `Confirm — ₱${monthly.toLocaleString('en-PH', { maximumFractionDigits: 0 })}/mo for ${months} mos`}
      </span>
      <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300 pointer-events-none" />
    </button>
  )
}

interface SummaryProps {
  tier: typeof TIERS[number]
  amount: number
  selectedTermMonths: number
  selectedPayoutLabel: string
  monthly: number
  totalRepay: number
  totalInterest: number
  utilAfter: number
  canApply: boolean
}

export function LoanSummaryCard({
  tier, amount, selectedTermMonths, selectedPayoutLabel,
  monthly, totalRepay, totalInterest, utilAfter, canApply,
}: SummaryProps) {
  const isHighUtil = utilAfter > 80

  // Calendar month calculation matching standard backend billing cycles
  const getFirstDebitDate = () => {
    const d = new Date()
    d.setMonth(d.getMonth() + 1)
    return d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })
  }

  return (
    <div className="sticky top-8">
      {/* Ambient Backlight Glow */}
      <div 
        className="absolute -inset-1 rounded-3xl blur-2xl opacity-70 transition-all duration-500 pointer-events-none"
        style={{ background: tier.glow }}
      />

      <div 
        className="relative rounded-2xl p-7 shadow-2xl border backdrop-blur-md overflow-hidden transition-all duration-500" 
        style={{ 
          background: tier.gradient, 
          borderColor: tier.border,
          color: tier.textOnCard 
        }}
      >
        {/* Subtle Architectural Grid Overlay */}
        <div 
          className="absolute inset-0 opacity-[0.07] pointer-events-none"
          style={{ 
            backgroundImage: `radial-gradient(${tier.accent} 1px, transparent 1px)`,
            backgroundSize: '16px 16px'
          }} 
        />
        
        {/* Glowing Top-Right Orb */}
        <div 
          className="absolute -top-24 -right-24 w-64 h-64 rounded-full blur-[80px] opacity-30 pointer-events-none transition-all duration-700" 
          style={{ background: tier.accent }} 
        />

        <div className="relative z-10">
          {/* Header Badge */}
          <div className="flex items-center justify-between pb-5 mb-6 border-b border-white/10">
            <div>
              <span className="text-[10px] font-black uppercase tracking-[0.25em] block font-mono" style={{ color: tier.accent }}>
                {tier.name} Tier Facility
              </span>
              <p className="text-xs opacity-60 mt-0.5">Fixed Rate · Diminishing Balance</p>
            </div>
            <div className="w-8 h-8 rounded-full border border-white/15 flex items-center justify-center bg-white/5 font-mono text-xs font-bold" style={{ color: tier.accent }}>
              3%
            </div>
          </div>

          {/* Principal Display */}
          <div className="mb-8">
            <div className="flex justify-between items-center mb-2">
              <span className="text-[11px] font-bold uppercase tracking-[0.15em] opacity-70 font-mono">Net Disbursement</span>
              <span 
                className="text-[11px] font-medium px-2.5 py-1 rounded-md border backdrop-blur-md font-mono truncate max-w-[160px]" 
                style={{ borderColor: `${tier.accent}40`, color: tier.accent, background: `${tier.accent}15` }}
              >
                To: {selectedPayoutLabel}
              </span>
            </div>
            <div className="flex items-baseline gap-1 font-mono">
              <span className="text-2xl font-normal opacity-60" aria-label="Philippine Peso">₱</span>
              <span className="text-5xl font-extrabold tracking-tight tabular-nums">
                {amount.toLocaleString('en-PH')}
              </span>
            </div>
          </div>

          {/* Schedule Breakdown Table */}
          <div className="space-y-3.5 py-4 border-y border-white/10 mb-6 font-mono text-[13px]">
            <div className="flex items-center justify-between">
              <span className="opacity-60">Term duration</span>
              <span className="font-semibold">{selectedTermMonths} Months</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="opacity-60">Monthly installment</span>
              <span className="font-semibold text-base" style={{ color: tier.accent }}>
                ₱{monthly.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="opacity-60">Total interest cost</span>
              <span className="font-semibold opacity-90">
                ₱{totalInterest.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
            <div className="flex items-center justify-between pt-1 border-t border-white/5 text-xs opacity-50">
              <span>Total repayment obligation</span>
              <span>₱{totalRepay.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
          </div>

          {/* Utilization Bar */}
          <div className="mb-6">
            <div className="flex justify-between text-[11px] font-mono mb-2">
              <span className="opacity-60">Post-loan line utilization</span>
              <span className={`font-bold ${isHighUtil ? 'text-rose-400' : ''}`} style={{ color: isHighUtil ? '#FB7185' : tier.accent }}>
                {utilAfter}%
              </span>
            </div>
            <div className="h-2 w-full rounded-full overflow-hidden bg-black/40 p-0.5 border border-white/5">
              <div 
                className="h-full rounded-full transition-all duration-500 ease-out" 
                style={{ 
                  width: `${utilAfter}%`, 
                  background: isHighUtil ? 'linear-gradient(90deg, #F43F5E, #FB7185)' : tier.accent 
                }} 
              />
            </div>
            {isHighUtil && (
              <p className="text-[10px] text-rose-400/90 font-mono mt-1.5 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-pulse" />
                High utilization may affect future tier increases.
              </p>
            )}
          </div>

          {/* First Payment Due Notice */}
          <div className="flex items-center gap-3 p-3.5 rounded-xl mb-6 bg-black/20 border border-white/5 text-xs font-mono">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={tier.accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0">
              <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
            </svg>
            <span className="opacity-80">
              First debit scheduled for <strong className="text-white font-semibold">{getFirstDebitDate()}</strong>
            </span>
          </div>

          <SubmitButton canApply={canApply} monthly={monthly} months={selectedTermMonths} accent={tier.accent} />
          
          <p className="text-center text-[11px] opacity-40 mt-3.5 font-mono">
            Instant disbursement · Secure 256-bit encryption
          </p>
        </div>
      </div>

      {/* Legal Disclaimer Footer */}
      <div className="mt-3 px-4 py-3 rounded-xl bg-slate-100/60 dark:bg-white/[0.02] border border-slate-200/60 dark:border-white/5 text-[11px] leading-relaxed text-slate-500 dark:text-neutral-500">
        By confirming, you authorize Lend IT Be to disburse funds and execute mandatory debit agreements at <strong className="text-slate-700 dark:text-neutral-400">3.00% monthly interest</strong>. Early repayment is permitted without penalties.
      </div>
    </div>
  )
}

export function TransactionOverlay({ phase, amount, disbursementMethod, tier }: {
  phase: Phase; amount: number; disbursementMethod?: string; tier: typeof TIERS[number]
}) {
  if (phase === 'idle') return null
  
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md animate-in fade-in duration-300">
      <div 
        className="w-full max-w-sm mx-4 rounded-3xl p-8 flex flex-col items-center text-center shadow-[0_25px_50px_-12px_rgba(0,0,0,0.7)] border border-white/10 relative overflow-hidden animate-in zoom-in-95 duration-300" 
        style={{ background: tier.gradient, color: tier.textOnCard }}
      >
        <div className="absolute -top-24 -left-24 w-48 h-48 rounded-full blur-[60px] opacity-20 pointer-events-none" style={{ background: tier.accent }} />

        {phase === 'processing' && (
          <>
            <div className="relative w-20 h-20 mb-6 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border-4 opacity-20 animate-pulse" style={{ borderColor: tier.accent }} />
              <svg className="animate-spin w-16 h-16" viewBox="0 0 64 64" fill="none">
                <circle cx="32" cy="32" r="26" stroke={tier.accent} strokeWidth="4" strokeDasharray="120 40" strokeLinecap="round" />
              </svg>
              <div className="absolute w-3 h-3 rounded-full shadow-lg" style={{ background: tier.accent }} />
            </div>
            <span className="text-[10px] font-black uppercase tracking-[0.3em] mb-2 font-mono" style={{ color: tier.accent }}>
              Executing Transfer
            </span>
            <p className="font-mono text-3xl font-extrabold tabular-nums mb-1">₱{amount.toLocaleString('en-PH')}</p>
            <p className="text-xs opacity-70 mt-1 max-w-[220px]">
              Routing capital to <span className="text-white font-medium">{disbursementMethod ?? 'your account'}</span>…
            </p>
          </>
        )}

        {phase === 'success' && (
          <>
            <div 
              className="w-20 h-20 rounded-full flex items-center justify-center mb-6 shadow-2xl scale-100 animate-in zoom-in duration-300" 
              style={{ background: `${tier.accent}20`, border: `2px solid ${tier.accent}` }}
            >
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke={tier.accent} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="animate-in slide-in-from-bottom-2 duration-300">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <span className="text-[10px] font-black uppercase tracking-[0.3em] mb-2 font-mono" style={{ color: tier.accent }}>
              Capital Disbursed
            </span>
            <p className="font-mono text-3xl font-extrabold tabular-nums mb-1">₱{amount.toLocaleString('en-PH')}</p>
            <p className="text-xs opacity-70 mt-1">
              Successfully credited to {disbursementMethod ?? 'your account'}
            </p>
          </>
        )}
      </div>
    </div>
  )
}