// src/app/(borrower)/apply/components/PayoutControls.tsx
'use client'

import { useState } from 'react'
import { BANKS, EWALLETS, LogoBadge } from '@/lib/payment-catalog'
import { NewPayoutFormState, inputClass } from '../apply-utils'

export function PayoutOption({ active, onClick, icon, iconBg, iconColor, title, subtitle }: {
  active: boolean
  onClick: () => void
  icon: React.ReactNode
  iconBg?: string
  iconColor?: string
  title: string
  subtitle: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative flex items-center gap-4 p-4 rounded-xl border text-left transition-all duration-200 ${
        active
          ? 'border-slate-900 dark:border-white bg-white dark:bg-white/[0.08] shadow-[0_4px_20px_rgba(0,0,0,0.06)] scale-[1.005]'
          : 'bg-slate-50/50 dark:bg-white/[0.02] border-slate-200/60 dark:border-white/[0.06] hover:bg-slate-100/70 dark:hover:bg-white/[0.05] hover:border-slate-300 dark:hover:border-white/15'
      }`}
    >
      {iconBg ? (
        <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 shadow-inner transition-transform group-hover:scale-105" style={{ background: iconBg, color: iconColor }}>
          {icon}
        </div>
      ) : (
        <div className="transition-transform group-hover:scale-105">{icon}</div>
      )}
      
      <div className="flex-1 min-w-0">
        <p className="text-[14px] font-semibold tracking-tight text-slate-900 dark:text-white truncate">{title}</p>
        <p className={`text-[12px] mt-0.5 truncate font-mono ${active ? 'text-slate-600 dark:text-slate-300 font-medium' : 'text-slate-500 dark:text-neutral-400'}`}>
          {subtitle}
        </p>
      </div>

      <div className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 transition-all duration-200 ${
        active 
          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 scale-100' 
          : 'border-2 border-slate-300 dark:border-white/20 scale-90 opacity-60 group-hover:opacity-100'
      }`}>
        {active && (
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        )}
      </div>
    </button>
  )
}

export function NewPayoutForm({ newMethod, setNewMethod, onCancel }: {
  newMethod: NewPayoutFormState
  setNewMethod: (v: NewPayoutFormState) => void
  onCancel: () => void
}) {
  const [tab, setTab] = useState<'ewallet' | 'bank'>(newMethod.bank_name ? 'bank' : 'ewallet')
  const [bankSearchOpen, setBankSearchOpen] = useState(false)
  const [bankQuery, setBankQuery] = useState('')

  const filteredBanks = BANKS.filter(b => b.name.toLowerCase().includes(bankQuery.toLowerCase()))

  return (
    <div className="p-5 rounded-2xl border border-slate-300 dark:border-white/20 bg-slate-50/90 dark:bg-[#131722] shadow-xl flex flex-col gap-4 animate-in fade-in slide-in-from-top-2 duration-200">
      <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/10 pb-3">
        <h4 className="text-[13px] font-bold uppercase tracking-[0.15em] text-slate-800 dark:text-neutral-200 font-mono">
          Add Disbursement Destination
        </h4>
        <button type="button" onClick={onCancel} className="text-xs font-semibold text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors">
          Cancel
        </button>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-200/60 dark:bg-white/[0.05]">
        {(['ewallet', 'bank'] as const).map(t => (
          <button
            key={t}
            type="button"
            onClick={() => { 
              setTab(t); 
              setNewMethod({ ...newMethod, method_type: t === 'ewallet' ? 'gcash' : 'bank_transfer', bank_name: '', label: '' }) 
            }}
            className={`py-2 rounded-lg text-[12px] font-bold transition-all ${
              tab === t
                ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-800 dark:text-neutral-400 dark:hover:text-neutral-200'
            }`}
          >
            {t === 'ewallet' ? 'E-Wallet (Instant)' : 'Bank Account'}
          </button>
        ))}
      </div>

      {/* E-Wallet Selector */}
      {tab === 'ewallet' && (
        <div className="grid grid-cols-3 gap-2.5">
          {EWALLETS.map(w => {
            const active = newMethod.label === w.label
            return (
              <button
                key={w.key}
                type="button"
                onClick={() => setNewMethod({ ...newMethod, method_type: w.method_type, label: w.label, bank_name: '' })}
                className={`flex flex-col items-center gap-2 p-3 rounded-xl transition-all border ${
                  active
                    ? 'border-slate-900 dark:border-white bg-white dark:bg-white/10 shadow-md ring-1 ring-slate-900 dark:ring-white'
                    : 'border-slate-200 dark:border-white/10 bg-white/50 dark:bg-white/[0.02] hover:border-slate-300 dark:hover:border-white/20'
                }`}
              >
                <LogoBadge label={w.label} size={32} />
                <span className={`text-[11px] font-bold truncate w-full text-center ${active ? 'text-slate-900 dark:text-white' : 'text-slate-600 dark:text-neutral-400'}`}>
                  {w.label}
                </span>
              </button>
            )
          })}
        </div>
      )}

      {/* Bank Search Popover */}
      {tab === 'bank' && (
        <div className="relative">
          <button
            type="button"
            onClick={() => setBankSearchOpen(o => !o)}
            className="w-full flex items-center justify-between px-4 py-3.5 rounded-xl bg-white dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 text-left hover:border-slate-300 transition-colors"
          >
            {newMethod.bank_name ? (
              <span className="flex items-center gap-2.5">
                <LogoBadge label={newMethod.bank_name} size={24} />
                <span className="text-[14px] font-semibold text-slate-900 dark:text-white">{newMethod.bank_name}</span>
              </span>
            ) : (
              <span className="text-[14px] text-slate-400 font-medium">Search & select financial institution…</span>
            )}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`text-slate-400 transition-transform duration-200 ${bankSearchOpen ? 'rotate-180' : ''}`}>
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>

          {bankSearchOpen && (
            <div className="absolute z-30 mt-2 w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#1a1f2e] shadow-2xl overflow-hidden animate-in fade-in duration-150">
              <div className="p-2 border-b border-slate-100 dark:border-white/10 bg-slate-50 dark:bg-black/20">
                <input
                  autoFocus
                  value={bankQuery}
                  onChange={e => setBankQuery(e.target.value)}
                  placeholder="Type bank name (e.g. BPI, BDO, UnionBank)..."
                  className="w-full px-3 py-2 rounded-lg text-[13px] font-mono bg-white dark:bg-white/10 outline-none border border-transparent focus:border-slate-300 dark:focus:border-white/30 text-slate-900 dark:text-white placeholder:text-slate-400"
                />
              </div>
              <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-white/5">
                {filteredBanks.length > 0 ? filteredBanks.map(bank => (
                  <button
                    key={bank.name}
                    type="button"
                    onClick={() => {
                      setNewMethod({ ...newMethod, method_type: 'bank_transfer', bank_name: bank.name, label: '' })
                      setBankSearchOpen(false)
                      setBankQuery('')
                    }}
                    className="w-full flex items-center gap-3 px-3.5 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-white/10 transition-colors"
                  >
                    <LogoBadge label={bank.name} size={24} />
                    <span className="text-[13px] font-medium text-slate-800 dark:text-neutral-200">{bank.name}</span>
                  </button>
                )) : (
                  <div className="px-4 py-6 text-center">
                    <p className="text-[13px] font-medium text-slate-500 dark:text-neutral-400">No matching banks found</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">Try searching for an acronym or full institution name.</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Account Details */}
      <div className="flex flex-col gap-3">
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400 mb-1.5 font-mono">
            Registered Account Name
          </label>
          <input
            className={inputClass}
            placeholder="e.g. JUAN DELA CRUZ"
            value={newMethod.account_name}
            onChange={e => setNewMethod({ ...newMethod, account_name: e.target.value.toUpperCase() })}
          />
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400 mb-1.5 font-mono">
            {tab === 'ewallet' ? 'Mobile Number' : 'Account Number'}
          </label>
          <input
            className={`${inputClass} font-mono`}
            placeholder={tab === 'ewallet' ? '09XX XXX XXXX' : '0000 0000 0000'}
            inputMode="numeric"
            value={newMethod.account_number}
            onChange={e => setNewMethod({ ...newMethod, account_number: e.target.value.replace(/[^\d]/g, '') })}
          />
        </div>

        {tab === 'bank' && !newMethod.bank_name && (
          <div className="flex items-center gap-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 text-xs">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            <span>Please select a bank from the dropdown above to continue.</span>
          </div>
        )}
      </div>
    </div>
  )
}