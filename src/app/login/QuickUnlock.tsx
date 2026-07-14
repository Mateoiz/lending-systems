// src/app/login/QuickUnlock.tsx
'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { startAuthentication } from '@simplewebauthn/browser'
import { startPasskeyLogin, verifyPasskeyLogin } from '@/app/actions/biometric'
import { verifyPin } from '@/app/actions/pin'

export default function QuickUnlock({ onUsePassword }: { onUsePassword: () => void }) {
  const router = useRouter()
  const [mode, setMode] = useState<'idle' | 'pin'>('idle')
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleBiometric() {
    setError('')
    setBusy(true)
    try {
      const options = await startPasskeyLogin()
      const assertion = await startAuthentication({ optionsJSON: options })
      const result = await verifyPasskeyLogin(assertion)
      if (result.error) {
        setError(result.error)
      } else {
        router.push('/dashboard')
      }
    } catch {
      setError('Biometric unlock was cancelled or is unavailable on this device.')
    } finally {
      setBusy(false)
    }
  }

  async function handlePinSubmit() {
    setError('')
    setBusy(true)
    const result = await verifyPin(pin)
    setBusy(false)
    if (result.error) {
      setError(result.error)
      setPin('')
    } else {
      router.push('/dashboard')
    }
  }

  return (
    <div className="space-y-5">
      <div className="text-center">
        <div
          className="mx-auto mb-4 w-14 h-14 rounded-2xl flex items-center justify-center"
          style={{ background: 'rgba(59,130,246,0.12)', border: '1px solid rgba(59,130,246,0.25)' }}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#60a5fa" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>
          </svg>
        </div>
        <h2 className="font-serif text-2xl text-white mb-1">Welcome back</h2>
        <p className="font-mono text-xs" style={{ color: 'rgba(255,255,255,0.35)' }}>
          Unlock with biometrics or your PIN
        </p>
      </div>

      {error && (
        <div
          className="flex items-center gap-2.5 rounded-xl p-3.5 text-sm text-red-400"
          style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)' }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
            <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
          {error}
        </div>
      )}

      {mode === 'idle' && (
        <div className="space-y-3">
          <button
            type="button"
            onClick={handleBiometric}
            disabled={busy}
            className="btn-glow flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-semibold text-white disabled:opacity-50"
            style={{ background: 'linear-gradient(135deg,#1d4ed8,#3b82f6)', boxShadow: '0 0 30px -5px rgba(59,130,246,0.4)' }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 6v12m-3-2.818l.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
            </svg>
            {busy ? 'Waiting…' : 'Use Face ID / Fingerprint'}
          </button>

          <button
            type="button"
            onClick={() => setMode('pin')}
            className="flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-semibold text-slate-300 border transition-all hover:bg-white/[0.06]"
            style={{ borderColor: 'rgba(255,255,255,0.1)' }}
          >
            Enter PIN instead
          </button>
        </div>
      )}

      {mode === 'pin' && (
        <div className="space-y-3">
          <input
            autoFocus
            type="password"
            inputMode="numeric"
            maxLength={6}
            value={pin}
            onChange={e => setPin(e.target.value.replace(/\D/g, ''))}
            onKeyDown={e => e.key === 'Enter' && handlePinSubmit()}
            placeholder="Enter PIN"
            className="input-field text-center tracking-[0.5em] text-lg"
            style={{ paddingLeft: 16 }}
          />
          <button
            type="button"
            onClick={handlePinSubmit}
            disabled={busy || pin.length < 4}
            className="btn-glow flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-semibold text-white disabled:opacity-40"
            style={{ background: 'linear-gradient(135deg,#1d4ed8,#3b82f6)' }}
          >
            {busy ? 'Checking…' : 'Unlock'}
          </button>
          <button
            type="button"
            onClick={() => { setMode('idle'); setError('') }}
            className="w-full text-center text-xs text-slate-400 hover:text-slate-300"
          >
            ← Back
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={onUsePassword}
        className="w-full text-center font-mono text-[11px] tracking-wide text-blue-400 hover:text-blue-300 pt-2"
      >
        Use password instead
      </button>
    </div>
  )
}