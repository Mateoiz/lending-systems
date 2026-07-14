    'use client'

    import { useState } from 'react'
    import Link from 'next/link'

    type Tier = { name: string; accent: string; foil: string; gradient: string; textOnCard: string }

    export default function WalletHero({
    balance, last4, cardholderName, tier, hasActiveLoan,
    }: {
    balance: number
    last4: string
    cardholderName: string
    tier: Tier
    hasActiveLoan: boolean
    }) {
    const [visible, setVisible] = useState(true)

    return (
        <div
        className="rounded-2xl p-8 relative overflow-hidden shadow-xl"
        style={{ background: tier.gradient, color: tier.textOnCard }}
        >
        <div
            className="absolute inset-0 opacity-[0.16] mix-blend-overlay pointer-events-none"
            style={{ background: `conic-gradient(from 200deg at 80% 15%, ${tier.foil}, transparent 35%, ${tier.foil} 55%, transparent 80%, ${tier.foil})` }}
        />
        <div
            className="absolute inset-0 opacity-[0.06] pointer-events-none mix-blend-overlay"
            style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%27120%27 height=%27120%27%3E%3Cfilter id=%27n%27%3E%3CfeTurbulence type=%27fractalNoise%27 baseFrequency=%270.9%27 numOctaves=%272%27/%3E%3C/filter%3E%3Crect width=%27100%25%27 height=%27100%25%27 filter=%27url(%23n)%27/%3E%3C/svg%3E")' }}
        />
        <div
            className="absolute -top-16 -right-16 w-64 h-64 rounded-full blur-[70px] opacity-30 pointer-events-none"
            style={{ background: tier.accent }}
        />

        <div className="relative">
            <div className="flex items-start justify-between mb-8">
            <div className="flex items-center gap-2">
                <svg width="30" height="22" viewBox="0 0 30 22" fill="none">
                <rect x="0.5" y="0.5" width="29" height="21" rx="4" fill={`${tier.accent}33`} stroke={tier.accent} strokeWidth="1" />
                <line x1="0.5" y1="7.5" x2="29.5" y2="7.5" stroke={tier.accent} strokeWidth="1" opacity="0.6" />
                <line x1="10" y1="0.5" x2="10" y2="21.5" stroke={tier.accent} strokeWidth="1" opacity="0.6" />
                </svg>
                <span
                className="text-[11px] font-bold uppercase tracking-[0.2em] px-2.5 py-1 rounded-full"
                style={{ backgroundColor: `${tier.accent}22`, color: tier.accent, border: `1px solid ${tier.accent}55` }}
                >
                {tier.name} Wallet
                </span>
            </div>
            <span className="text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: tier.accent }}>
                Lend IT Be
            </span>
            </div>

            <div className="flex items-center gap-3 mb-3">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] opacity-70" style={{ color: tier.accent }}>
                Wallet Balance
            </p>
            <button
                type="button"
                onClick={() => setVisible(v => !v)}
                aria-label={visible ? 'Hide balance' : 'Show balance'}
                className="opacity-60 hover:opacity-100 transition-opacity"
            >
                {visible ? (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z" /><circle cx="12" cy="12" r="3" />
                </svg>
                ) : (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-7 0-11-7-11-7a18.5 18.5 0 0 1 4.22-5.06M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 7 11 7a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" /><line x1="1" y1="1" x2="23" y2="23" />
                </svg>
                )}
            </button>
            </div>

            <p className="font-mono text-5xl sm:text-6xl font-semibold tracking-tight tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
            {visible ? `₱${balance.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '₱••••••••'}
            </p>

            <div className="mt-5 flex items-center justify-between">
            <p className="font-mono text-[13px] tracking-[0.25em] opacity-70">
                •••• •••• •••• {last4}
            </p>
            <p className="font-mono text-[11px] tracking-widest opacity-60 truncate max-w-[45%]">
                {cardholderName}
            </p>
            </div>

            <div className="mt-6 pt-6 flex flex-wrap items-center gap-3" style={{ borderTop: `1px solid ${tier.accent}22` }}>
            <Link
                href="/wallet"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-[14px] font-extrabold transition-all hover:brightness-105"
                style={{ backgroundColor: tier.accent, color: '#0a0f18' }}
            >
                Open Wallet →
            </Link>
            {hasActiveLoan && (
                <Link
                href="/loans"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-[14px] font-bold transition-all"
                style={{ backgroundColor: `${tier.accent}18`, color: tier.textOnCard, border: `1px solid ${tier.accent}33` }}
                >
                Pay a loan
                </Link>
            )}
            </div>
        </div>
        </div>
    )
    }