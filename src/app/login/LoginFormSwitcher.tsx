// src/app/login/LoginFormSwitcher.tsx
'use client'

import { useState } from 'react'
import QuickUnlock from './QuickUnlock'

export default function LoginFormSwitcher({
  showQuickUnlockDefault,
  hasQuickLogin,
  hasError,
  loginAction,
}: {
  showQuickUnlockDefault: boolean
  hasQuickLogin: boolean
  hasError: boolean
  loginAction: (formData: FormData) => void
}) {
  const [showQuickUnlock, setShowQuickUnlock] = useState(showQuickUnlockDefault)

  if (showQuickUnlock) {
    return <QuickUnlock onUsePassword={() => setShowQuickUnlock(false)} />
  }

  return (
    <>
      <div className="mb-8">
        <h2 className="font-serif text-3xl text-white mb-1.5">Sign in</h2>
        <p className="font-mono text-xs tracking-wide" style={{ color: 'rgba(255,255,255,0.3)' }}>
          Enter your credentials to access your dashboard
        </p>
      </div>

      {hasError && (
        <div
          className="mb-6 flex items-center gap-3 rounded-xl p-4 text-sm text-red-400"
          style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)' }}
          role="alert"
        >
          <svg className="shrink-0" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
          Invalid email or password. Please try again.
        </div>
      )}

      <form action={loginAction} className="space-y-5">
        <div>
          <label htmlFor="email" className="block font-mono text-[10px] uppercase tracking-[0.14em] mb-2"
            style={{ color: 'rgba(255,255,255,0.35)' }}>
            Email address
          </label>
          <div className="relative">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="4" width="20" height="16" rx="2"/>
                <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>
              </svg>
            </div>
            <input id="email" name="email" type="email" autoComplete="email" required placeholder="name@company.com" className="input-field" />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label htmlFor="password" className="font-mono text-[10px] uppercase tracking-[0.14em]"
              style={{ color: 'rgba(255,255,255,0.35)' }}>
              Password
            </label>
            <a href="/forgot-password" className="font-mono text-[10px] text-blue-400 hover:text-blue-300 transition-colors">
              Forgot password?
            </a>
          </div>
          <div className="relative">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2"/>
                <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
              </svg>
            </div>
            <input id="password" name="password" type="password" autoComplete="current-password" required placeholder="••••••••" className="input-field" />
          </div>
        </div>

        <button
          type="submit"
          className="btn-glow group mt-2 flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-semibold text-white"
          style={{ background: 'linear-gradient(135deg,#1d4ed8,#3b82f6)', boxShadow: '0 0 30px -5px rgba(59,130,246,0.4)' }}
        >
          Sign in securely
          <svg className="transition-transform group-hover:translate-x-1" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12h14M12 5l7 7-7 7"/>
          </svg>
        </button>
      </form>

      {hasQuickLogin && (
        <button
          type="button"
          onClick={() => setShowQuickUnlock(true)}
          className="mt-4 w-full text-center font-mono text-[11px] tracking-wide text-blue-400 hover:text-blue-300"
        >
          Use Face ID / PIN instead
        </button>
      )}
    </>
  )
}