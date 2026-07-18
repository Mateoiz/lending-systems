// src/app/(borrower)/apply/apply-utils.ts

export const TIERS = [
  { 
    name: 'Starter',  
    min: 0,     
    max: 10000,  
    accent: '#8FA9F5', 
    glow: 'rgba(143, 169, 245, 0.15)',
    gradient: 'linear-gradient(145deg, #131722 0%, #1e243b 50%, #121520 100%)', 
    border: 'rgba(143, 169, 245, 0.25)',
    textOnCard: '#f4f5fb' 
  },
  { 
    name: 'Silver',   
    min: 10000, 
    max: 30000,  
    accent: '#E4E7EC', 
    glow: 'rgba(228, 231, 236, 0.12)',
    gradient: 'linear-gradient(145deg, #1e2128 0%, #3a3f4d 50%, #181a20 100%)', 
    border: 'rgba(228, 231, 236, 0.3)',
    textOnCard: '#ffffff' 
  },
  { 
    name: 'Gold',     
    min: 30000, 
    max: 60000,  
    accent: '#F3D27A', 
    glow: 'rgba(243, 210, 122, 0.18)',
    gradient: 'linear-gradient(145deg, #241b0c 0%, #4a3610 50%, #1a1307 100%)', 
    border: 'rgba(243, 210, 122, 0.35)',
    textOnCard: '#fffbe6' 
  },
  { 
    name: 'Platinum', 
    min: 60000, 
    max: Infinity, 
    accent: '#3ED9BE', 
    glow: 'rgba(62, 217, 190, 0.2)',
    gradient: 'linear-gradient(145deg, #041815 0%, #0a3830 50%, #03100e 100%)', 
    border: 'rgba(62, 217, 190, 0.35)',
    textOnCard: '#eafffb' 
  },
] as const

export const INTEREST_RATE = 0.03

export const TERMS = [
  { months: 3,  label: '3 Months',  sub: 'Short-term',  badge: 'Fastest Payoff' },
  { months: 6,  label: '6 Months',  sub: 'Standard',    badge: 'Most Popular'   },
  { months: 12, label: '12 Months', sub: 'Long-term',   badge: 'Lowest Monthly' },
] as const

export const PURPOSES = [
  'Business capital', 'Medical expenses', 'Education',
  'Home improvement', 'Emergency buffer', 'Personal growth', 'Refinancing', 'Other'
]

export const inputClass =
  'w-full px-4 py-3.5 rounded-xl text-[14px] font-medium bg-slate-100/80 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[var(--money-green)]/30 focus:border-[var(--money-green)] transition-all'

export type Phase = 'idle' | 'processing' | 'success'

export type PayoutMethod = {
  id: string
  method_type: 'bank_transfer' | 'gcash' | 'maya' | 'other_ewallet'
  label: string | null
  bank_name: string | null
  account_name: string
  account_number: string
}

export type NewPayoutFormState = {
  method_type: string
  label: string
  bank_name: string
  account_name: string
  account_number: string
}

export function getTier(limit: number) {
  const found = TIERS.find(t => limit >= t.min && (limit < t.max || t.max === Infinity))
  return found ?? TIERS[TIERS.length - 1]
}

export function calcAmortization(principal: number, rate: number, n: number) {
  if (principal <= 0 || n <= 0) return 0
  return (principal * rate * Math.pow(1 + rate, n)) / (Math.pow(1 + rate, n) - 1)
}