// src/app/(borrower)/security/SecuritySetup.tsx
'use client'

import { useState } from 'react'
import { startRegistration } from '@simplewebauthn/browser'
import { startPasskeyRegistration, verifyPasskeyRegistration } from '@/app/actions/biometric'
import { setPin } from '@/app/actions/pin'

// navigator.userAgentData is Chromium-only and not in TS's standard Navigator
// type, so we sniff the plain userAgent string instead — good enough for a label.
function getDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'This device'
  const ua = navigator.userAgent
  if (/iphone/i.test(ua)) return 'iPhone'
  if (/ipad/i.test(ua)) return 'iPad'
  if (/android/i.test(ua)) return 'Android device'
  if (/macintosh|mac os x/i.test(ua)) return 'Mac'
  if (/windows/i.test(ua)) return 'Windows PC'
  return 'This device'
}

export default function SecuritySetup() {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const [pin, setPinValue] = useState('')
  const [confirmPin, setConfirmPin] = useState('')

  async function handleEnableBiometric() {
    setBusy(true)
    setMessage(null)
    try {
      const options = await startPasskeyRegistration()
      const attestation = await startRegistration({ optionsJSON: options })
      const label = getDeviceLabel()
      const result = await verifyPasskeyRegistration(attestation, label)
      setMessage(
        result.success
          ? { type: 'success', text: 'Biometric sign-in enabled for this device.' }
          : { type: 'error', text: result.error ?? 'Something went wrong.' }
      )
    } catch {
      setMessage({ type: 'error', text: 'Setup was cancelled, or this device doesn’t support biometrics.' })
    } finally {
      setBusy(false)
    }
  }

  async function handleSetPin() {
    setBusy(true)
    setMessage(null)
    const result = await setPin(pin, confirmPin)
    setBusy(false)
    if (result.success) {
      setMessage({ type: 'success', text: 'PIN set. You can use it to sign in quickly next time.' })
      setPinValue('')
      setConfirmPin('')
    } else {
      setMessage({ type: 'error', text: result.error ?? 'Could not set PIN.' })
    }
  }

  return (
    <div className="max-w-lg space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-900 dark:text-white mb-1">Quick sign-in</h2>
        <p className="text-sm text-slate-500 dark:text-neutral-400">
          Set up biometrics or a PIN so you don't have to type your password every time on this device.
          Your password will always still work.
        </p>
      </div>

      {message && (
        <div
          className={`rounded-xl p-4 text-sm ${
            message.type === 'success'
              ? 'bg-[#146B5C]/10 text-[#146B5C] dark:text-[#3ED9BE] border border-[#146B5C]/20'
              : 'bg-[#A23B2E]/10 text-[#A23B2E] dark:text-[#F0897A] border border-[#A23B2E]/20'
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="rounded-2xl p-6 border border-slate-200/70 dark:border-white/[0.06] bg-white dark:bg-white/[0.02]">
        <p className="text-sm font-semibold text-slate-900 dark:text-white mb-1">Face ID / Fingerprint</p>
        <p className="text-[13px] text-slate-500 dark:text-neutral-400 mb-4">
          Uses your device's built-in biometrics. Nothing biometric is ever sent to our servers.
        </p>
        <button
          onClick={handleEnableBiometric}
          disabled={busy}
          className="px-5 py-2.5 rounded-xl text-[13px] font-bold text-white bg-[#146B5C] hover:bg-[#0F5548] transition-colors disabled:opacity-50"
        >
          {busy ? 'Setting up…' : 'Enable biometric sign-in'}
        </button>
      </div>

      <div className="rounded-2xl p-6 border border-slate-200/70 dark:border-white/[0.06] bg-white dark:bg-white/[0.02]">
        <p className="text-sm font-semibold text-slate-900 dark:text-white mb-1">PIN</p>
        <p className="text-[13px] text-slate-500 dark:text-neutral-400 mb-4">
          A 4–6 digit code as a fallback if biometrics aren't available.
        </p>
        <div className="flex flex-col gap-3 max-w-xs">
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            placeholder="New PIN"
            value={pin}
            onChange={e => setPinValue(e.target.value.replace(/\D/g, ''))}
            className="px-4 py-2.5 rounded-xl text-[14px] bg-[var(--surface)] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white outline-none"
          />
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            placeholder="Confirm PIN"
            value={confirmPin}
            onChange={e => setConfirmPin(e.target.value.replace(/\D/g, ''))}
            className="px-4 py-2.5 rounded-xl text-[14px] bg-[var(--surface)] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white outline-none"
          />
          <button
            onClick={handleSetPin}
            disabled={busy || pin.length < 4 || confirmPin.length < 4}
            className="px-5 py-2.5 rounded-xl text-[13px] font-bold text-white bg-[#146B5C] hover:bg-[#0F5548] transition-colors disabled:opacity-50 self-start"
          >
            {busy ? 'Saving…' : 'Set PIN'}
          </button>
        </div>
      </div>
    </div>
  )
}