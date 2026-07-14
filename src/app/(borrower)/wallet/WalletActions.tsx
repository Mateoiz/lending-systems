'use client'

import { useState, useActionState } from 'react'
import { useFormStatus } from 'react-dom'
import { requestCashOut, payLoanFromWallet, type WalletActionState } from './actions'

type Tier = {
  accent: string
  gradient: string
  textOnCard: string
  name: string
}

interface Loan {
  id: string
  principal_amount: number
  monthly_amortization: number | null
  due_date: string | null
  status: string
}

interface Props {
  walletId:    string | null
  balance:     number
  activeLoans: Loan[]
  borrowerId:  string
  tier:        Tier
}

// ── Quick action button — pure Tailwind, no JS event handlers ─────────────
function ActionBtn({
  label, sub, icon, onClick, disabled,
}: {
  label: string; sub: string; icon: React.ReactNode; onClick: () => void; disabled?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex flex-col items-center gap-2.5 py-5 px-4 rounded-2xl transition-all
                 disabled:opacity-40 disabled:pointer-events-none
                 bg-slate-50 hover:bg-slate-100 border border-slate-200/80
                 dark:bg-white/[0.03] dark:hover:bg-white/[0.06] dark:border-white/[0.07]"
    >
      <div className="w-11 h-11 rounded-xl flex items-center justify-center
                      bg-slate-100 border border-slate-200
                      dark:bg-white/[0.06] dark:border-white/[0.1]">
        {icon}
      </div>
      <div className="text-center">
        <p className="text-[13px] font-bold text-slate-900 dark:text-white leading-none">{label}</p>
        <p className="text-[11px] mt-0.5 text-slate-500 dark:text-neutral-500">{sub}</p>
      </div>
    </button>
  )
}

// ── Modal — no JS hover, pure Tailwind ────────────────────────────────────
function Modal({ open, onClose, title, children }: {
  open: boolean; onClose: () => void; title: string; children: React.ReactNode
}) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center px-4 pb-4 sm:pb-0">
      <div className="absolute inset-0 bg-black/50 dark:bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-md rounded-2xl p-6 flex flex-col gap-5 shadow-2xl
                      bg-white dark:bg-[#111318]
                      border border-slate-200 dark:border-white/[0.1]">
        <div className="flex items-center justify-between">
          <h3 className="text-[16px] font-bold text-slate-900 dark:text-white">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center transition-all
                       text-slate-400 dark:text-neutral-500
                       bg-slate-100 hover:bg-slate-200
                       dark:bg-white/[0.06] dark:hover:bg-white/[0.1]"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

function SubmitBtn({ label }: { label: string }) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full py-3.5 rounded-xl text-[14px] font-extrabold text-white transition-all
                 disabled:opacity-50 disabled:pointer-events-none
                 bg-blue-600 hover:bg-blue-500 dark:bg-blue-500/80 dark:hover:bg-blue-500
                 border border-blue-500/30"
    >
      {pending ? 'Processing…' : label}
    </button>
  )
}

// ── Loan selector button ───────────────────────────────────────────────────
function LoanSelectBtn({ loan, selected, onClick }: {
  loan: Loan; selected: boolean; onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center justify-between px-4 py-3.5 rounded-xl transition-all text-left w-full border ${
        selected
          ? 'bg-blue-500/10 dark:bg-blue-400/10 border-blue-500/30 dark:border-blue-400/30'
          : 'bg-slate-50 dark:bg-white/[0.04] border-slate-200 dark:border-white/[0.07] hover:bg-slate-100 dark:hover:bg-white/[0.07]'
      }`}
    >
      <div>
        <p className="text-[13px] font-bold text-slate-900 dark:text-white">
          ₱{Number(loan.principal_amount).toLocaleString('en-PH')}
        </p>
        <p className="text-[11px] mt-0.5 text-slate-500 dark:text-neutral-500">
          {loan.status === 'overdue' ? '⚠ Overdue' : 'Active'} · Due{' '}
          {loan.due_date
            ? new Date(loan.due_date).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })
            : '—'}
        </p>
      </div>
      <p className="font-mono text-[12px] text-right text-slate-500 dark:text-neutral-400"
         style={{ fontFamily: 'monospace' }}>
        ₱{Number(loan.monthly_amortization ?? 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}
        <span className="block text-[10px] text-slate-400 dark:text-neutral-600">/mo due</span>
      </p>
    </button>
  )
}

// ── Balance pill ───────────────────────────────────────────────────────────
function BalancePill({ balance }: { balance: number }) {
  return (
    <div className="flex items-center justify-between px-4 py-3 rounded-xl
                    bg-slate-50 dark:bg-white/[0.04]
                    border border-slate-200 dark:border-white/[0.08]">
      <span className="text-[12px] text-slate-500 dark:text-neutral-500">Wallet balance</span>
      <span className="font-mono text-[14px] font-bold text-slate-900 dark:text-white"
            style={{ fontFamily: 'monospace' }}>
        ₱{Number(balance).toLocaleString('en-PH', { minimumFractionDigits: 2 })}
      </span>
    </div>
  )
}

// ── Success state ─────────────────────────────────────────────────────────
function SuccessState({ title, body, onClose, iconClass }: {
  title: string; body: string; onClose: () => void; iconClass: string
}) {
  return (
    <div className="flex flex-col items-center gap-3 py-6 text-center">
      <div className={`w-14 h-14 rounded-full flex items-center justify-center ${iconClass}`}>
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="20 6 9 17 4 12"/>
        </svg>
      </div>
      <p className="text-[16px] font-bold text-slate-900 dark:text-white">{title}</p>
      <p className="text-[13px] text-slate-500 dark:text-neutral-400">{body}</p>
      <button
        type="button"
        onClick={onClose}
        className="mt-2 px-6 py-2.5 rounded-xl text-[13px] font-bold
                   text-slate-700 dark:text-neutral-200
                   bg-slate-100 hover:bg-slate-200
                   dark:bg-white/[0.08] dark:hover:bg-white/[0.12] transition-all"
      >
        Done
      </button>
    </div>
  )
}

// ── Main ───────────────────────────────────────────────────────────────────
export default function WalletActions({ balance, activeLoans }: Props) {
  const [modal, setModal] = useState<'pay' | 'withdraw' | null>(null)

const [payState, payAction]           = useActionState<WalletActionState | null, FormData>(payLoanFromWallet, null)
const [withdrawState, withdrawAction] = useActionState<WalletActionState | null, FormData>(requestCashOut, null)

  const [selectedLoan,   setSelectedLoan]   = useState<string>('')
  const [withdrawAmount, setWithdrawAmount] = useState('')
  const [withdrawDest,   setWithdrawDest]   = useState('')

  const close = () => setModal(null)

  const ACTIONS = [
    {
      label: 'Pay Loan',
      sub: 'From wallet',
      disabled: activeLoans.length === 0 || balance <= 0,
      onClick: () => setModal('pay'),
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
             className="stroke-emerald-600 dark:stroke-emerald-400">
          <rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/>
        </svg>
      ),
    },
    {
      label: 'Withdraw',
      sub: 'To bank / e-wallet',
      disabled: balance < 100,
      onClick: () => setModal('withdraw'),
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
             className="stroke-blue-600 dark:stroke-blue-400">
          <path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/>
        </svg>
      ),
    },
    {
      label: 'Request Loan',
      sub: 'Get funds now',
      disabled: false,
      onClick: () => { window.location.href = '/apply' },
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
             className="stroke-violet-600 dark:stroke-violet-400">
          <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
        </svg>
      ),
    },
    {
      label: 'Loan History',
      sub: 'View all loans',
      disabled: false,
      onClick: () => { window.location.href = '/loans' },
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
             className="stroke-amber-600 dark:stroke-amber-400">
          <path d="M3 3v18h18"/><path d="M18.7 8.3l-5.2 5.2-3-3-3.5 3.5"/>
        </svg>
      ),
    },
  ]

  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {ACTIONS.map(a => (
          <ActionBtn key={a.label} label={a.label} sub={a.sub} icon={a.icon}
                     onClick={a.onClick} disabled={a.disabled} />
        ))}
      </div>

      {/* ── Pay Loan modal ── */}
      <Modal open={modal === 'pay'} onClose={close} title="Pay Loan from Wallet">
        {payState?.success ? (
          <SuccessState
            title="Payment successful"
            body="Your loan balance has been updated."
            onClose={close}
            iconClass="bg-emerald-500/10 border border-emerald-500/25 stroke-emerald-500 dark:stroke-emerald-400"
          />
        ) : (
          <form action={payAction} className="flex flex-col gap-4">
            <BalancePill balance={balance} />

            <div className="flex flex-col gap-2">
              <label className="text-[12px] font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-500">
                Select loan
              </label>
              {activeLoans.map(loan => (
                <LoanSelectBtn
                  key={loan.id}
                  loan={loan}
                  selected={selectedLoan === loan.id}
                  onClick={() => setSelectedLoan(loan.id)}
                />
              ))}
            </div>

            <input type="hidden" name="loan_id" value={selectedLoan} />
            <input
              type="hidden"
              name="amount"
              value={selectedLoan
                ? activeLoans.find(l => l.id === selectedLoan)?.monthly_amortization ?? 0
                : 0}
            />

            {payState?.error && (
              <p className="text-[13px] font-medium text-red-500 dark:text-red-400">⚠ {payState.error}</p>
            )}

            <SubmitBtn label={
              selectedLoan
                ? `Pay ₱${Number(activeLoans.find(l => l.id === selectedLoan)?.monthly_amortization ?? 0)
                    .toLocaleString('en-PH', { minimumFractionDigits: 2 })}`
                : 'Select a loan'
            } />
          </form>
        )}
      </Modal>

      {/* ── Withdraw modal ── */}
      <Modal open={modal === 'withdraw'} onClose={close} title="Withdraw Funds">
        {withdrawState?.success ? (
          <SuccessState
            title="Withdrawal requested"
            body="Funds will arrive within 1–2 banking days depending on your destination."
            onClose={close}
            iconClass="bg-blue-500/10 border border-blue-500/25 stroke-blue-500 dark:stroke-blue-400"
          />
        ) : (
          <form action={withdrawAction} className="flex flex-col gap-4">
            <BalancePill balance={balance} />

            {/* Amount */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-500">
                Amount
              </label>
              <div className="flex items-center gap-2 px-4 py-3 rounded-xl
                              bg-slate-50 dark:bg-white/[0.05]
                              border border-slate-200 dark:border-white/[0.1]">
                <span className="text-[16px] font-bold text-slate-400 dark:text-neutral-600">₱</span>
                <input
                  type="number"
                  name="amount"
                  min={100}
                  max={balance}
                  step={100}
                  value={withdrawAmount}
                  onChange={e => setWithdrawAmount(e.target.value)}
                  placeholder="0.00"
                  className="flex-1 bg-transparent outline-none font-mono text-xl font-semibold
                             text-slate-900 dark:text-white placeholder-slate-300 dark:placeholder-white/20"
                  style={{ fontFamily: 'monospace', fontSize: 16 }}
                />
              </div>
              {/* Quick picks */}
              <div className="flex gap-2 mt-1">
                {[500, 1000, 2000].map(amt => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setWithdrawAmount(String(Math.min(amt, balance)))}
                    disabled={balance < amt}
                    className="px-3 py-1.5 rounded-lg text-[12px] font-bold transition-all disabled:opacity-30
                               text-slate-600 dark:text-neutral-400
                               bg-slate-100 hover:bg-slate-200
                               dark:bg-white/[0.06] dark:hover:bg-white/[0.1]
                               border border-slate-200 dark:border-white/[0.08]"
                  >
                    ₱{amt.toLocaleString()}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setWithdrawAmount(String(balance))}
                  className="px-3 py-1.5 rounded-lg text-[12px] font-bold transition-all
                             text-slate-600 dark:text-neutral-400
                             bg-slate-100 hover:bg-slate-200
                             dark:bg-white/[0.06] dark:hover:bg-white/[0.1]
                             border border-slate-200 dark:border-white/[0.08]"
                >
                  Max
                </button>
              </div>
            </div>

            {/* Destination */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-500">
                Send to
              </label>
              <input
                type="text"
                name="destination"
                value={withdrawDest}
                onChange={e => setWithdrawDest(e.target.value)}
                placeholder="e.g. GCash 09XX XXX XXXX or BDO account"
                className="px-4 py-3 rounded-xl outline-none text-[14px] transition-colors
                           text-slate-900 dark:text-white
                           placeholder-slate-400 dark:placeholder-white/25
                           bg-slate-50 dark:bg-white/[0.05]
                           border border-slate-200 dark:border-white/[0.1]
                           focus:border-blue-400 dark:focus:border-blue-500/60
                           focus:ring-2 focus:ring-blue-400/20 dark:focus:ring-blue-500/20"
                style={{ fontSize: 16 }}
              />
            </div>

            {withdrawState?.error && (
              <p className="text-[13px] font-medium text-red-500 dark:text-red-400">⚠ {withdrawState.error}</p>
            )}

            <p className="text-[11px] text-slate-400 dark:text-neutral-600">
              Withdrawals are processed within 1–2 banking days. Minimum: ₱100.
            </p>

            <SubmitBtn label="Confirm Withdrawal" />
          </form>
        )}
      </Modal>
    </>
  )
}