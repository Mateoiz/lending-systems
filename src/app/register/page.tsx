'use client'

import { useState, useRef, useMemo, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { registerBorrower, type RegisterPayload } from '@/app/actions/register'

// ─── Formatting Helpers ───────────────────────────────────────────────────────

const toTitle = (s: string) =>
  s.replace(/(^|[\s\-])(\S)/g, (_, b, c) => b + c.toUpperCase())

const filterName = (s: string) =>
  s.replace(/[^a-zA-ZÀ-ÿñÑ\s\-'.]/g, '')

const fmtMobile = (raw: string): string => {
  const isIntl = raw.startsWith('+')
  const digits = raw.replace(/\D/g, '').slice(0, isIntl ? 12 : 11)
  if (isIntl) {
    const d = digits.startsWith('63') ? digits.slice(2) : digits
    let o = '+63 ' + d.slice(0, 3)
    if (d.length > 3) o += ' ' + d.slice(3, 6)
    if (d.length > 6) o += ' ' + d.slice(6, 10)
    return o.trim()
  }
  let o = digits.slice(0, 4)
  if (digits.length > 4) o += ' ' + digits.slice(4, 7)
  if (digits.length > 7) o += ' ' + digits.slice(7, 11)
  return o.trim()
}

const fmtId = (raw: string, type: string): string => {
  switch (type) {
    case 'philsys_id': {
      const d = raw.replace(/\D/g, '').slice(0, 12)
      let r = d.slice(0, 4)
      if (d.length > 4) r += '-' + d.slice(4, 8)
      if (d.length > 8) r += '-' + d.slice(8, 12)
      return r
    }
    case 'passport':
      return raw.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 9)
    case 'drivers_license': {
      const a = raw.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 11)
      let r = a.slice(0, 3)
      if (a.length > 3) r += '-' + a.slice(3, 5)
      if (a.length > 5) r += '-' + a.slice(5, 11)
      return r
    }
    case 'umid': case 'sss_id': {
      const d = raw.replace(/\D/g, '').slice(0, 10)
      let r = d.slice(0, 2)
      if (d.length > 2) r += '-' + d.slice(2, 9)
      if (d.length > 9) r += '-' + d.slice(9)
      return r
    }
    default:
      return raw.replace(/[^A-Z0-9\-]/gi, '').toUpperCase().slice(0, 20)
  }
}

const idPlaceholder = (type: string): string =>
  ({ philsys_id: 'XXXX-XXXX-XXXX', passport: 'PH1234567', drivers_license: 'N01-12-123456', umid: '12-3456789-0', sss_id: '34-5678901-2', postal_id: 'XXXXXXXXXX', other: 'ID Number' })[type] ?? 'ID Number'

const fmtCurrency = (raw: string): string => {
  const d = raw.replace(/\D/g, '')
  return d ? parseInt(d, 10).toLocaleString('en-PH') : ''
}

const calcAge = (dob: string): number | null => {
  if (!dob) return null
  const b = new Date(dob); const now = new Date()
  let age = now.getFullYear() - b.getFullYear()
  if (now.getMonth() < b.getMonth() || (now.getMonth() === b.getMonth() && now.getDate() < b.getDate())) age--
  return isNaN(age) ? null : age
}

const pwStrength = (pw: string) => {
  if (!pw) return null
  let s = 0
  if (pw.length >= 8) s++; if (pw.length >= 12) s++
  if (/[A-Z]/.test(pw)) s++; if (/[0-9]/.test(pw)) s++; if (/[^A-Za-z0-9]/.test(pw)) s++
  return [
    null,
    { label: 'Weak',        color: '#ef4444', pct: 20 },
    { label: 'Fair',        color: '#f97316', pct: 40 },
    { label: 'Good',        color: '#eab308', pct: 60 },
    { label: 'Strong',      color: '#22c55e', pct: 80 },
    { label: 'Very Strong', color: '#10b981', pct: 100 },
  ][Math.min(s, 5)]
}

const PH_PROVINCES = ['Metro Manila','Abra','Agusan del Norte','Agusan del Sur','Aklan','Albay','Antique','Apayao','Aurora','Basilan','Bataan','Batanes','Batangas','Benguet','Biliran','Bohol','Bukidnon','Bulacan','Cagayan','Camarines Norte','Camarines Sur','Camiguin','Capiz','Catanduanes','Cavite','Cebu','Cotabato','Davao de Oro','Davao del Norte','Davao del Sur','Davao Occidental','Davao Oriental','Dinagat Islands','Eastern Samar','Guimaras','Ifugao','Ilocos Norte','Ilocos Sur','Iloilo','Isabela','Kalinga','La Union','Laguna','Lanao del Norte','Lanao del Sur','Leyte','Maguindanao del Norte','Maguindanao del Sur','Marinduque','Masbate','Misamis Occidental','Misamis Oriental','Mountain Province','Negros Occidental','Negros Oriental','Northern Samar','Nueva Ecija','Nueva Vizcaya','Occidental Mindoro','Oriental Mindoro','Palawan','Pampanga','Pangasinan','Quezon','Quirino','Rizal','Romblon','Samar','Sarangani','Siquijor','Sorsogon','South Cotabato','Southern Leyte','Sultan Kudarat','Sulu','Surigao del Norte','Surigao del Sur','Tarlac','Tawi-Tawi','Zambales','Zamboanga del Norte','Zamboanga del Sur','Zamboanga Sibugay']

const PROCESSING_STEPS = [
  { label: 'Encrypting personal data',      duration: 1600 },
  { label: 'Verifying identity details',    duration: 2000 },
  { label: 'Running credit pre-screening',  duration: 2200 },
  { label: 'Generating borrower profile',   duration: 1800 },
  { label: 'Securing your account',         duration: 1400 },
]

// ─── Sub-components ───────────────────────────────────────────────────────────

function StatusIcon({ touched, error, filled }: { touched: boolean; error?: string; filled: boolean }) {
  if (!touched) return null
  if (!error && filled)
    return <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-emerald-400"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg></span>
  if (error)
    return <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-red-400"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg></span>
  return null
}

function FieldError({ error }: { error?: string }) {
  if (!error) return null
  return (
    <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-red-400" style={{ animation: 'fadeUp 0.2s ease' }}>
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
      {error}
    </p>
  )
}

function FieldHint({ hint }: { hint?: string }) {
  if (!hint) return null
  return (
    <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-white/25">
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
      {hint}
    </p>
  )
}

function Section({ title, desc, children }: { title: string; desc: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl p-6 sm:p-8 shadow-xl" style={{ background: 'rgba(255,255,255,0.035)', border: '1px solid rgba(255,255,255,0.08)', backdropFilter: 'blur(8px)' }}>
      <div className="mb-6 pb-4" style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
        <h3 className="text-lg text-white mb-1" style={{ fontFamily: "'DM Serif Display', serif" }}>{title}</h3>
        <p className="text-xs text-slate-400">{desc}</p>
      </div>
      {children}
    </div>
  )
}

function Field({ label, required = true, optional = false, error, hint, rightEl, children }: {
  label: string; required?: boolean; optional?: boolean; error?: string; hint?: string; rightEl?: React.ReactNode; children: React.ReactNode
}) {
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <label className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-widest text-slate-400">
          {label}
          {required && !optional && <span className="text-red-400/70 text-[10px]">*</span>}
          {optional && <span className="text-[9px] font-mono text-white/20 bg-white/[0.05] px-1.5 py-0.5 rounded tracking-wide normal-case">optional</span>}
        </label>
        {rightEl}
      </div>
      {children}
      {error ? <FieldError error={error} /> : <FieldHint hint={hint} />}
    </div>
  )
}

// ─── Processing Overlay ───────────────────────────────────────────────────────

function ProcessingOverlay({ onDone }: { onDone: () => void }) {
  const [consentTouched, setConsentTouched] = useState(false)

  const [stepIndex, setStepIndex]   = useState(0)
  const [doneSteps, setDoneSteps]   = useState<number[]>([])
  const [finished, setFinished]     = useState(false)
  const [fadeOut, setFadeOut]       = useState(false)
  const [progress, setProgress]     = useState(0)

  useEffect(() => {
    const totalTime = PROCESSING_STEPS.reduce((s, x) => s + x.duration, 0)
    let acc = 0
    PROCESSING_STEPS.forEach((step, i) => {
      const delay = PROCESSING_STEPS.slice(0, i).reduce((s, x) => s + x.duration, 0)
      setTimeout(() => { setStepIndex(i); setProgress(Math.round((acc / totalTime) * 100)); acc += step.duration }, delay)
    })
    setTimeout(() => { setDoneSteps(PROCESSING_STEPS.map((_, i) => i)); setProgress(100) }, totalTime - 200)
    setTimeout(() => setFinished(true), totalTime + 400)
    setTimeout(() => setFadeOut(true), totalTime + 2400)
    setTimeout(() => onDone(), totalTime + 3000)
  }, []) // eslint-disable-line

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center"
      style={{ background: 'rgba(10,18,34,0.97)', backdropFilter: 'blur(24px)', transition: 'opacity 0.6s ease', opacity: fadeOut ? 0 : 1 }}>
      <style>{`
        @keyframes spin-cw  { to { transform: rotate(360deg);  } }
        @keyframes spin-ccw { to { transform: rotate(-360deg); } }
        @keyframes pulse-ring { 0%,100% { transform: scale(0.92); opacity:0.6; } 50% { transform: scale(1.08); opacity:1; } }
        @keyframes draw-check { from { stroke-dashoffset: 60; } to { stroke-dashoffset: 0; } }
        @keyframes success-pop { 0% { transform: scale(0.6); opacity:0; } 60% { transform: scale(1.08); opacity:1; } 100% { transform: scale(1); opacity:1; } }
        @keyframes particle { 0% { transform: translate(0,0) scale(1); opacity:1; } 100% { transform: translate(var(--tx),var(--ty)) scale(0); opacity:0; } }
        @keyframes fadeUp { from { opacity:0; transform:translateY(10px); } to { opacity:1; transform:translateY(0); } }
      `}</style>
      <div className="flex flex-col items-center w-full max-w-sm px-8" style={{ animation: 'fadeUp 0.5s ease both' }}>
        <div className="relative w-28 h-28 mb-10">
          {!finished ? (
            <>
              <div className="absolute inset-0 rounded-full" style={{ border: '1px solid rgba(255,255,255,0.06)' }} />
              <svg className="absolute inset-0 w-full h-full" style={{ animation: 'spin-cw 1.6s linear infinite' }} viewBox="0 0 112 112">
                <defs><linearGradient id="ag" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stopColor="#3b82f6" stopOpacity="0"/><stop offset="100%" stopColor="#60a5fa"/></linearGradient></defs>
                <circle cx="56" cy="56" r="52" fill="none" stroke="url(#ag)" strokeWidth="3" strokeDasharray="160 170" strokeLinecap="round"/>
              </svg>
              <svg className="absolute inset-3 w-[calc(100%-24px)] h-[calc(100%-24px)]" style={{ animation: 'spin-ccw 2.4s linear infinite' }} viewBox="0 0 88 88">
                <circle cx="44" cy="44" r="40" fill="none" stroke="#1d4ed8" strokeWidth="2" strokeDasharray="60 200" strokeLinecap="round"/>
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-16 h-16 rounded-full flex items-center justify-center" style={{ background: 'rgba(59,130,246,0.1)', animation: 'pulse-ring 2s ease-in-out infinite', border: '1px solid rgba(59,130,246,0.25)' }}>
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#60a5fa" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 6v12m-3-2.818l.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="absolute inset-0 rounded-full" style={{ background: 'radial-gradient(circle, rgba(52,211,153,0.18) 0%, transparent 70%)', animation: 'pulse-ring 2s ease-in-out infinite' }} />
              <div className="absolute inset-0 rounded-full flex items-center justify-center" style={{ background: 'rgba(52,211,153,0.12)', border: '2px solid rgba(52,211,153,0.5)', animation: 'success-pop 0.5s cubic-bezier(0.34,1.56,0.64,1) both' }}>
                <svg width="44" height="44" viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" stroke="#34d399" strokeWidth="2.5" style={{ strokeDasharray: 60, strokeDashoffset: 60, animation: 'draw-check 0.5s 0.1s ease forwards' }}/>
                </svg>
              </div>
              {[...Array(8)].map((_, i) => {
                const angle = (i / 8) * Math.PI * 2
                const dist = 55 + Math.random() * 20
                return <div key={i} className="absolute w-1.5 h-1.5 rounded-full" style={{ top:'50%',left:'50%',marginTop:-3,marginLeft:-3, background: i % 2 === 0 ? '#34d399' : '#60a5fa', '--tx': `${Math.cos(angle)*dist}px`, '--ty': `${Math.sin(angle)*dist}px`, animation: `particle 0.7s ${i*0.05}s ease-out both` } as React.CSSProperties}/>
              })}
            </>
          )}
        </div>
        {!finished ? (
          <div className="text-center mb-8">
            <h2 className="text-xl font-bold text-white mb-1" style={{ fontFamily: "'DM Serif Display',serif" }}>Setting Up Your Account</h2>
            <p className="text-xs text-slate-500 font-mono uppercase tracking-widest">Please wait — do not close this tab</p>
          </div>
        ) : (
          <div className="text-center mb-8" style={{ animation: 'fadeUp 0.4s ease both' }}>
            <h2 className="text-xl font-bold text-emerald-400 mb-1" style={{ fontFamily: "'DM Serif Display',serif" }}>You're all set!</h2>
            <p className="text-xs text-slate-400 font-mono uppercase tracking-widest">Redirecting to your dashboard…</p>
          </div>
        )}
        <div className="w-full h-1 rounded-full mb-8 overflow-hidden" style={{ background: 'rgba(255,255,255,0.06)' }}>
          <div className="h-full rounded-full transition-all duration-700 ease-out" style={{ width: `${progress}%`, background: finished ? 'linear-gradient(90deg,#059669,#34d399)' : 'linear-gradient(90deg,#1d4ed8,#60a5fa)' }}/>
        </div>
        <div className="w-full space-y-3">
          {PROCESSING_STEPS.map((step, i) => {
            const isDone = doneSteps.includes(i)
            const isActive = !isDone && stepIndex === i
            return (
              <div key={i} className="flex items-center gap-3" style={{ opacity: !isDone && !isActive ? 0.3 : 1, transition: 'opacity 0.4s ease' }}>
                <div className="w-5 h-5 flex-shrink-0 flex items-center justify-center rounded-full" style={{ background: isDone ? 'rgba(52,211,153,0.15)' : isActive ? 'rgba(59,130,246,0.15)' : 'rgba(255,255,255,0.04)', border: `1px solid ${isDone ? 'rgba(52,211,153,0.4)' : isActive ? 'rgba(59,130,246,0.4)' : 'rgba(255,255,255,0.1)'}`, transition: 'all 0.4s ease' }}>
                  {isDone ? <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#34d399" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                  : isActive ? <div className="w-2 h-2 rounded-full bg-blue-400" style={{ animation: 'pulse-ring 1s ease-in-out infinite' }}/>
                  : <div className="w-1.5 h-1.5 rounded-full bg-white/20"/>}
                </div>
                <span className="text-xs font-mono" style={{ color: isDone ? '#34d399' : isActive ? '#93c5fd' : 'rgba(255,255,255,0.4)', transition: 'color 0.4s ease' }}>
                  {step.label}{isDone && ' ✓'}
                </span>
              </div>
            )
          })}
        </div>
        <p className="mt-10 text-[10px] font-mono text-white/[0.15] text-center uppercase tracking-widest">Secured · RA 10173 Compliant · 256-bit Encryption</p>
      </div>
    </div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────

const BASE_BG    = '#0f1b2e'
const CARD_BG    = 'rgba(255,255,255,0.038)'
const CARD_BORDER = 'rgba(255,255,255,0.085)'

export default function RegisterPage() {
  const router = useRouter()
const [consentTouched, setConsentTouched] = useState(false)

  // Global states
  const [error, setError]               = useState<string | null>(null)
  const [submitting, setSubmitting]     = useState(false)
  const [showProcessing, setShowProcessing] = useState(false)

  // Scanner states
  const [isScanning, setIsScanning]     = useState(false)
  const [scanComplete, setScanComplete] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Password UI states
  const [showPassword, setShowPassword]         = useState(false)
  const [showConfirmPw, setShowConfirmPw]       = useState(false)
  const [confirmPassword, setConfirmPassword]   = useState('')
  const [confirmPwTouched, setConfirmPwTouched] = useState(false)

  // Income display (formatted vs raw)
  const [incomeDisplay, setIncomeDisplay] = useState('')

  // Validation state
  const [touched, setTouched]       = useState<Record<string, boolean>>({})
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  // Form data
  const [form, setForm] = useState<Partial<RegisterPayload>>({
    civilStatus: 'single',
    employmentType: 'employed_private',
    idType: 'philsys_id',
    dataPrivacyConsent: false,
    creditCheckConsent: false,
  })

  const update = (patch: Partial<RegisterPayload>) => setForm(f => ({ ...f, ...patch }))

  // ── Validation ────────────────────────────────────────────────────────────

  const validate = (name: string, value: unknown): string => {
    const v = value as string
    switch (name) {
      case 'fullName':
        if (!v?.trim()) return 'Full legal name is required'
        if (v.trim().length < 3) return 'Must be at least 3 characters'
        if (!/\s/.test(v.trim())) return 'Please include first and last name'
        return ''
      case 'email':
        if (!v?.trim()) return 'Email address is required'
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return 'Enter a valid email address'
        return ''
      case 'password':
        if (!v) return 'Password is required'
        if (v.length < 8) return 'Must be at least 8 characters'
        return ''
      case 'confirmPassword':
        if (!v) return 'Please confirm your password'
        if (v !== form.password) return 'Passwords do not match'
        return ''
      case 'firstName':
        if (!v?.trim()) return 'First name is required'
        if (v.trim().length < 2) return 'Must be at least 2 characters'
        return ''
      case 'lastName':
        if (!v?.trim()) return 'Last name is required'
        if (v.trim().length < 2) return 'Must be at least 2 characters'
        return ''
      case 'dateOfBirth': {
        if (!v) return 'Date of birth is required'
        const age = calcAge(v)
        if (age === null) return 'Invalid date'
        if (age < 18) return 'You must be at least 18 years old'
        if (age > 100) return 'Please enter a valid date of birth'
        return ''
      }
      case 'mobileNumber': {
        if (!v?.trim()) return 'Mobile number is required'
        const digits = v.replace(/\D/g, '')
        if (digits.length !== 11 && digits.length !== 12) return 'Enter a valid PH number (09XX XXX XXXX)'
        if (digits.length === 11 && !digits.startsWith('09')) return 'Must start with 09'
        return ''
      }
      case 'addressLine1':
        if (!v?.trim()) return 'Street address is required'
        if (v.trim().length < 5) return 'Please enter a complete address'
        return ''
      case 'barangay':
        if (!v?.trim()) return 'Barangay is required'
        return ''
      case 'city':
        if (!v?.trim()) return 'City / Municipality is required'
        return ''
      case 'province':
        if (!v?.trim()) return 'Province is required'
        return ''
      case 'employerName':
        if (!v?.trim()) return 'Employer / business name is required'
        return ''
      case 'monthlyIncome':
        if (!v) return 'Monthly income is required'
        if (parseInt(v) < 1000) return 'Minimum monthly income is ₱1,000'
        return ''
      case 'yearsAtJob':
        if (v === '' || v === undefined || v === null) return 'Years at current job is required'
        if (parseFloat(v) < 0) return 'Cannot be a negative value'
        return ''
      case 'idNumber':
        if (!v?.trim()) return 'ID number is required'
        if (v.replace(/[\-\s]/g, '').length < 5) return 'Please enter a complete ID number'
        return ''
      default:
        return ''
    }
  }

  const touch = (name: string, value: unknown) => {
    setTouched(p => ({ ...p, [name]: true }))
    setFieldErrors(p => ({ ...p, [name]: validate(name, value) }))
  }

  const revalidate = (name: string, value: unknown) => {
    if (touched[name]) setFieldErrors(p => ({ ...p, [name]: validate(name, value) }))
  }

  // ── Input class builder ───────────────────────────────────────────────────

  const ic = (name: string, isScannedField = false, extraPr = false): string => {
    const base = `w-full rounded-lg px-4 py-3 ${extraPr ? 'pr-10' : 'pr-10'} text-sm text-white outline-none transition-all border placeholder-white/20 font-sans shadow-sm appearance-none`
    const scanned = isScannedField && scanComplete && !touched[name]
    if (scanned) return `${base} bg-emerald-500/[0.05] border-emerald-500/40`
    const err = touched[name] && fieldErrors[name]
    const ok  = touched[name] && !fieldErrors[name] && !!(form as Record<string, unknown>)[name]
    if (err) return `${base} border-red-500/50 bg-red-500/[0.04] focus:border-red-500/60 focus:ring-4 focus:ring-red-500/10`
    if (ok)  return `${base} border-emerald-500/45 bg-emerald-500/[0.04] focus:border-emerald-500/60 focus:ring-4 focus:ring-emerald-500/10`
    return `${base} bg-white/[0.04] border-white/[0.1] hover:bg-white/[0.06] hover:border-white/20 focus:border-blue-500/60 focus:bg-blue-500/[0.06] focus:ring-4 focus:ring-blue-500/10`
  }

  const selectClass = (name: string) =>
    ic(name) + ' custom-select-native'

  // ── Form progress ─────────────────────────────────────────────────────────

  const formProgress = useMemo(() => {
    const checks: boolean[] = [
      !!form.fullName?.trim(), !!form.email?.trim(), !!(form.password && form.password.length >= 8),
      !!(confirmPassword && confirmPassword === form.password),
      !!form.firstName?.trim(), !!form.lastName?.trim(), !!form.dateOfBirth,
      !!form.mobileNumber?.trim(), !!form.addressLine1?.trim(), !!form.barangay?.trim(),
      !!form.city?.trim(), !!form.province?.trim(), !!form.employerName?.trim(),
      !!form.monthlyIncome, !!form.yearsAtJob, !!form.idNumber?.trim(),
      !!form.dataPrivacyConsent, !!form.creditCheckConsent,
    ]
    return Math.round((checks.filter(Boolean).length / checks.length) * 100)
  }, [form, confirmPassword])

  // ── OCR scanner mock ──────────────────────────────────────────────────────

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setIsScanning(true); setScanComplete(false); setError(null)
    setTimeout(() => {
      update({ firstName: 'Ice Matthew', lastName: 'Ramirez', dateOfBirth: '2004-08-15', idNumber: 'PHL-1234-5678-9012' })
      setIsScanning(false); setScanComplete(true)
      window.scrollBy({ top: 300, behavior: 'smooth' })
    }, 3000)
  }

  // ── Submit ────────────────────────────────────────────────────────────────

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // Touch all fields to show errors
    const allFields = ['fullName','email','password','confirmPassword','firstName','lastName','dateOfBirth','mobileNumber','addressLine1','barangay','city','province','employerName','monthlyIncome','yearsAtJob','idNumber']
    const newErrors: Record<string, string> = {}
    allFields.forEach(f => {
      const val = f === 'confirmPassword' ? confirmPassword : (form as Record<string, unknown>)[f]
      newErrors[f] = validate(f, val)
    })
    setTouched(Object.fromEntries(allFields.map(f => [f, true])))
    setFieldErrors(newErrors)

    const hasErrors = Object.values(newErrors).some(Boolean)
    if (hasErrors || !form.dataPrivacyConsent || !form.creditCheckConsent) {
      setConsentTouched(true)
      setError(!form.dataPrivacyConsent || !form.creditCheckConsent
        ? 'You must agree to both consent statements to proceed.'
        : 'Please fix the errors above before submitting.')
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }

// replace the bottom of handleSubmit:
setSubmitting(true); setError(null)
try {
  const result = await registerBorrower(form as RegisterPayload)
  if (result?.error) {
    setError(result.error)
    setSubmitting(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
    return
  }
  if (result?.success) setShowProcessing(true)
} catch (err) {
  setError('Something went wrong. Please try again.')
  setSubmitting(false)
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
  }

  const age = calcAge(form.dateOfBirth ?? '')
  const strength = pwStrength(form.password ?? '')

  return (
    <>
      {showProcessing && <ProcessingOverlay onDone={() => router.push('/home')} />}

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=JetBrains+Mono:wght@400;500;600&display=swap');
        *, *::before, *::after { box-sizing: border-box; }
        .font-serif { font-family: 'DM Serif Display', Georgia, serif; }
        .font-mono  { font-family: 'JetBrains Mono', monospace; }

        @keyframes scan-line { 0%{top:0%;opacity:0}10%{opacity:1}90%{opacity:1}100%{top:100%;opacity:0} }
        .animate-scan { position:absolute;left:0;right:0;height:2px;background:#3b82f6;box-shadow:0 0 20px 5px rgba(59,130,246,0.5);animation:scan-line 2s ease-in-out infinite; }

        @keyframes fadeUp { from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)} }

        select.custom-select-native {
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='rgba(255,255,255,0.35)' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
          background-repeat: no-repeat; background-position: right 1rem center; background-size: 1em; padding-right: 2.5rem;
        }
        select.custom-select-native option { background-color: #0f1b2e; color: white; }

        input[type="date"]::-webkit-calendar-picker-indicator { filter: invert(0.5); opacity: 0.5; cursor: pointer; }
        input[type="number"]::-webkit-inner-spin-button,
        input[type="number"]::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }

        .btn-primary:hover:not(:disabled) { box-shadow: 0 0 35px -5px rgba(59,130,246,0.55); transform: translateY(-2px); filter: brightness(1.1); }
        .btn-primary:active:not(:disabled) { transform: translateY(0); }

        .checkbox-custom { appearance: none; width: 1.2rem; height: 1.2rem; border: 1px solid rgba(255,255,255,0.2); border-radius: 0.3rem; background: rgba(255,255,255,0.03); display: grid; place-content: center; cursor: pointer; transition: all 0.15s ease; flex-shrink: 0; }
        .checkbox-custom::before { content:""; width:0.6em;height:0.6em;transform:scale(0);transition:120ms transform ease-in-out;box-shadow:inset 1em 1em white;clip-path:polygon(14% 44%,0 65%,50% 100%,100% 16%,80% 0%,43% 62%); }
        .checkbox-custom:checked { background:#3b82f6;border-color:#3b82f6; }
        .checkbox-custom:checked::before { transform:scale(1); }
        .checkbox-custom:hover:not(:checked) { border-color: rgba(255,255,255,0.35); background: rgba(255,255,255,0.06); }

        .pw-toggle { position:absolute;right:10px;top:50%;transform:translateY(-50%);background:none;border:none;cursor:pointer;padding:4px;color:rgba(255,255,255,0.35);transition:color 0.2s; }
        .pw-toggle:hover { color:rgba(255,255,255,0.7); }
      `}</style>

      <div className="min-h-screen text-white font-sans selection:bg-blue-500/30 pb-24" style={{ background: BASE_BG }}>

        {/* ── Nav ── */}
        <nav className="fixed top-0 inset-x-0 z-50" style={{ background: 'rgba(15,27,46,0.88)', backdropFilter: 'blur(20px)', borderBottom: `1px solid ${CARD_BORDER}` }}>
          <div className="flex items-center justify-between px-6 lg:px-14 h-16">
            <a href="/" className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'rgba(59,130,246,0.2)', border: '1px solid rgba(59,130,246,0.4)' }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#60a5fa" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 6v12m-3-2.818l.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
              </div>
              <span className="font-semibold tracking-tight text-sm">Lend<span style={{ color: '#60a5fa' }}>it</span>Be</span>
            </a>
            <div className="flex items-center gap-4 text-sm">
              {/* Progress indicator */}
              <div className="hidden sm:flex items-center gap-3">
                <div className="h-1.5 w-28 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.07)' }}>
                  <div className="h-full rounded-full transition-all duration-500" style={{ width: `${formProgress}%`, background: formProgress === 100 ? 'linear-gradient(90deg,#059669,#34d399)' : 'linear-gradient(90deg,#1d4ed8,#60a5fa)' }}/>
                </div>
                <span className="font-mono text-[11px]" style={{ color: formProgress === 100 ? '#34d399' : 'rgba(255,255,255,0.35)' }}>{formProgress}%</span>
              </div>
              <span className="text-slate-400 hidden sm:inline">Have an account?</span>
              <Link href="/login" className="text-white hover:text-blue-400 transition-colors font-medium">Sign in</Link>
            </div>
          </div>
          {/* Nav bottom progress line */}
          <div className="absolute bottom-0 left-0 h-[2px] transition-all duration-500" style={{ width: `${formProgress}%`, background: formProgress === 100 ? 'linear-gradient(90deg,#059669,#34d399)' : 'linear-gradient(90deg,#1d4ed8,#60a5fa)', boxShadow: '0 0 8px rgba(96,165,250,0.4)' }}/>
        </nav>

        {/* ── Grid bg ── */}
        <div className="fixed inset-0 z-0 pointer-events-none">
          <div className="absolute inset-0" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,0.025) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,0.025) 1px,transparent 1px)', backgroundSize: '48px 48px', maskImage: 'radial-gradient(ellipse 100% 80% at 50% 0%,black 20%,transparent 100%)' }}/>
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[400px] rounded-full pointer-events-none" style={{ background: 'radial-gradient(ellipse, rgba(59,130,246,0.06) 0%, transparent 70%)' }}/>
        </div>

        <main className="relative z-10 max-w-3xl mx-auto pt-32 px-6">

          <div className="mb-10 text-center">
            <h1 className="font-serif text-3xl md:text-4xl text-white mb-3">Borrower Registration</h1>
            <p className="text-slate-400 text-sm max-w-lg mx-auto leading-relaxed">Upload your government ID to auto-fill this form, or enter your details manually below.</p>
          </div>

          {error && (
            <div className="mb-8 flex items-start gap-3 rounded-xl px-5 py-4 text-sm text-red-400" style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)' }}>
              <svg className="shrink-0 mt-0.5" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
              <span>{error}</span>
            </div>
          )}

          {/* ── ID Scanner ── */}
          <div className="mb-10">
            <div onClick={() => !isScanning && fileInputRef.current?.click()}
              className={`relative overflow-hidden rounded-2xl border-2 border-dashed transition-all duration-300 flex flex-col items-center justify-center text-center p-10 cursor-pointer ${isScanning ? 'border-blue-500 bg-blue-500/5' : scanComplete ? 'border-emerald-500 bg-emerald-500/5' : 'border-white/15 hover:border-blue-400/50'}`}
              style={{ background: isScanning ? 'rgba(59,130,246,0.04)' : scanComplete ? 'rgba(52,211,153,0.04)' : 'rgba(255,255,255,0.02)' }}>
              <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleFileUpload}/>
              {isScanning ? (
                <><div className="animate-scan"/>
                  <div className="w-16 h-16 mb-4 relative"><div className="absolute inset-0 border-4 border-blue-500/30 rounded-lg animate-pulse"/><div className="absolute inset-2 border-4 border-blue-400 rounded-lg animate-spin" style={{ animationDuration:'3s' }}/></div>
                  <h3 className="text-lg font-bold text-blue-400 mb-1">Scanning Document…</h3>
                  <p className="text-xs text-blue-300/60 font-mono uppercase tracking-widest">Extracting OCR Data</p></>
              ) : scanComplete ? (
                <><div className="w-16 h-16 mb-4 rounded-full bg-emerald-500/20 flex items-center justify-center"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#34d399" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg></div>
                  <h3 className="text-lg font-bold text-emerald-400 mb-1">Extraction Successful</h3>
                  <p className="text-sm text-emerald-300/60">Personal details have been auto-filled below.</p>
                  <button onClick={e => { e.stopPropagation(); setScanComplete(false); fileInputRef.current!.value = '' }} className="mt-4 text-xs text-white/30 hover:text-white/60 transition-colors underline underline-offset-2">Upload a different ID</button></>
              ) : (
                <><div className="w-16 h-16 mb-4 rounded-2xl bg-white/[0.04] flex items-center justify-center text-white/40"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 15v4c0 1.1.9 2 2 2h14a2 2 0 0 0 2-2v-4M17 8l-5-5-5 5M12 3v12"/></svg></div>
                  <h3 className="text-lg text-white mb-2" style={{ fontFamily: "'DM Serif Display',serif" }}>Fast Track: Upload ID</h3>
                  <p className="text-sm text-slate-400 max-w-sm">Tap here to upload a photo of your primary ID. We'll securely extract the text and fill the form for you.</p>
                  <p className="mt-3 text-xs text-white/20 font-mono">JPG · PNG · HEIC supported</p></>
              )}
            </div>
          </div>

          {/* ── Province datalist ── */}
          <datalist id="ph-provinces">{PH_PROVINCES.map(p => <option key={p} value={p}/>)}</datalist>

          <form onSubmit={handleSubmit} noValidate className="space-y-8">

            {/* ── Section 1: Account Credentials ── */}
            <Section title="1. Account Credentials" desc="These details will be used to log into your borrower portal.">
              <div className="space-y-5">
                <Field label="Full Legal Name" error={touched.fullName ? fieldErrors.fullName : undefined}
                  hint="Used as your account display name — legal name fields follow below"
>
                  <div className="relative">
                    <input type="text" maxLength={100} className={ic('fullName')}
                      value={form.fullName ?? ''} placeholder="Juan Rizal Dela Cruz"
                      onChange={e => { const v = toTitle(filterName(e.target.value)); update({ fullName: v }); revalidate('fullName', v) }}
                      onBlur={e => touch('fullName', e.target.value)}/>
                    <StatusIcon touched={!!touched.fullName} error={fieldErrors.fullName} filled={!!form.fullName?.trim()}/>
                  </div>
                </Field>

                <div className="grid md:grid-cols-2 gap-5">
                  <Field label="Email Address" error={touched.email ? fieldErrors.email : undefined}>
                    <div className="relative">
                      <input type="email" maxLength={254} className={ic('email')}
                        value={form.email ?? ''} placeholder="juan@example.com"
                        onChange={e => { const v = e.target.value.toLowerCase().trim(); update({ email: v }); revalidate('email', v) }}
                        onBlur={e => touch('email', e.target.value)}/>
                      <StatusIcon touched={!!touched.email} error={fieldErrors.email} filled={!!form.email?.trim()}/>
                    </div>
                  </Field>

                  {/* Empty col spacer on mobile so grid aligns — password spans 2 cols conceptually but we use 2 separate rows */}
                </div>

                {/* Password + Confirm in a 2-col grid */}
                <div className="grid md:grid-cols-2 gap-5">
                  <Field label="Password" error={touched.password ? fieldErrors.password : undefined}>
                    <div className="relative">
                      <input type={showPassword ? 'text' : 'password'} minLength={8} maxLength={128}
                        className={ic('password') + ' !pr-20'}
                        value={form.password ?? ''} placeholder="Min. 8 characters"
                        onChange={e => { update({ password: e.target.value }); revalidate('password', e.target.value); if (confirmPwTouched) setFieldErrors(p => ({ ...p, confirmPassword: e.target.value !== confirmPassword ? 'Passwords do not match' : '' })) }}
                        onBlur={e => touch('password', e.target.value)}/>
                      <button type="button" className="pw-toggle !right-8" onClick={() => setShowPassword(v => !v)} tabIndex={-1}>
                        {showPassword
                          ? <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                          : <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>}
                      </button>
                      <StatusIcon touched={!!touched.password} error={fieldErrors.password} filled={!!form.password}/>
                    </div>
                    {/* Strength meter */}
                    {form.password && (
                      <div className="mt-2">
                        <div className="h-1 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.07)' }}>
                          <div className="h-full rounded-full transition-all duration-500" style={{ width: `${strength?.pct ?? 0}%`, background: strength?.color }}/>
                        </div>
                        <div className="flex items-center justify-between mt-1">
                          <span className="text-[10px] font-mono" style={{ color: strength?.color }}>{strength?.label}</span>
                          <span className="text-[10px] text-white/20 font-mono">{form.password.length}/128</span>
                        </div>
                        <div className="flex gap-3 mt-1.5 flex-wrap">
                          {[['8+ chars', form.password.length >= 8],['Uppercase', /[A-Z]/.test(form.password)],['Number', /[0-9]/.test(form.password)],['Symbol', /[^A-Za-z0-9]/.test(form.password)]].map(([label, met]) => (
                            <span key={label as string} className="text-[10px] font-mono flex items-center gap-1" style={{ color: met ? '#34d399' : 'rgba(255,255,255,0.25)' }}>
                              {met ? '✓' : '○'} {label}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </Field>

                  <Field label="Confirm Password" error={confirmPwTouched ? fieldErrors.confirmPassword : undefined}>
                    <div className="relative">
                      <input type={showConfirmPw ? 'text' : 'password'} maxLength={128}
                        className={(() => {
                          const base = 'w-full rounded-lg px-4 py-3 pr-20 text-sm text-white outline-none transition-all border placeholder-white/20 font-sans shadow-sm'
                          const err = confirmPwTouched && fieldErrors.confirmPassword
                          const ok  = confirmPwTouched && !fieldErrors.confirmPassword && !!confirmPassword
                          if (err) return `${base} border-red-500/50 bg-red-500/[0.04] focus:border-red-500/60 focus:ring-4 focus:ring-red-500/10`
                          if (ok)  return `${base} border-emerald-500/45 bg-emerald-500/[0.04] focus:border-emerald-500/60 focus:ring-4 focus:ring-emerald-500/10`
                          return `${base} bg-white/[0.04] border-white/[0.1] hover:bg-white/[0.06] hover:border-white/20 focus:border-blue-500/60 focus:bg-blue-500/[0.06] focus:ring-4 focus:ring-blue-500/10`
                        })()}
                        value={confirmPassword} placeholder="Re-enter password"
                        onPaste={e => e.preventDefault()}
                        onChange={e => {
                          setConfirmPassword(e.target.value)
                          if (confirmPwTouched) setFieldErrors(p => ({ ...p, confirmPassword: validate('confirmPassword', e.target.value) }))
                        }}
                        onBlur={e => { setConfirmPwTouched(true); setFieldErrors(p => ({ ...p, confirmPassword: validate('confirmPassword', e.target.value) })) }}/>
                      <button type="button" className="pw-toggle !right-8" onClick={() => setShowConfirmPw(v => !v)} tabIndex={-1}>
                        {showConfirmPw
                          ? <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                          : <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>}
                      </button>
                      <StatusIcon touched={confirmPwTouched} error={fieldErrors.confirmPassword} filled={!!confirmPassword && confirmPassword === form.password}/>
                    </div>
                    <FieldHint hint="Paste is disabled for security — please type your password again"/>
                  </Field>
                </div>
              </div>
            </Section>

            {/* ── Section 2: Personal Identity ── */}
            <Section title="2. Personal Identity" desc="Ensure all names match your government-issued identification exactly.">
              <div className="grid md:grid-cols-3 gap-5 mb-5">
                {[
                  { key: 'firstName', label: 'First Name', ph: 'Juan', req: true },
                  { key: 'middleName', label: 'Middle Name', ph: 'Rizal (optional)', req: false },
                  { key: 'lastName', label: 'Last Name', ph: 'Dela Cruz', req: true },
                ].map(({ key, label, ph, req }) => (
                  <Field key={key} label={label} required={req} optional={!req}
                    error={req && touched[key] ? fieldErrors[key] : undefined}>
                    <div className="relative">
                      <input type="text" maxLength={50}
                        className={`${ic(key, ['firstName','lastName'].includes(key))} ${scanComplete && ['firstName','lastName'].includes(key) && !touched[key] ? '!border-emerald-500/40 !bg-emerald-500/[0.05]' : ''}`}
                        value={(form as Record<string, string>)[key] ?? ''} placeholder={ph}
                        onChange={e => {
                          const v = toTitle(filterName(e.target.value))
                          update({ [key]: v } as Partial<RegisterPayload>)
                          if (req) revalidate(key, v)
                        }}
                        onBlur={e => req && touch(key, e.target.value)}/>
                      {req && <StatusIcon touched={!!touched[key]} error={fieldErrors[key]} filled={!!((form as Record<string, string>)[key]?.trim())}/>}
                    </div>
                  </Field>
                ))}
              </div>

              <div className="grid md:grid-cols-3 gap-5">
                <Field label="Date of Birth"
                  error={touched.dateOfBirth ? fieldErrors.dateOfBirth : undefined}
                  rightEl={age !== null && !fieldErrors.dateOfBirth ? <span className="font-mono text-[11px] text-blue-400/80 bg-blue-500/10 px-2 py-0.5 rounded-full">{age} yrs old</span> : age !== null && age < 18 ? <span className="font-mono text-[11px] text-red-400/80 bg-red-500/10 px-2 py-0.5 rounded-full">{age} yrs old</span> : undefined}>
                  <div className="relative">
                    <input type="date" max={new Date(new Date().setFullYear(new Date().getFullYear() - 18)).toISOString().split('T')[0]}
                      className={`${ic('dateOfBirth', true)} ${scanComplete && !touched.dateOfBirth ? '!border-emerald-500/40 !bg-emerald-500/[0.05]' : ''}`}
                      value={form.dateOfBirth ?? ''}
                      onChange={e => { update({ dateOfBirth: e.target.value }); revalidate('dateOfBirth', e.target.value) }}
                      onBlur={e => touch('dateOfBirth', e.target.value)}/>
                    <StatusIcon touched={!!touched.dateOfBirth} error={fieldErrors.dateOfBirth} filled={!!form.dateOfBirth && !fieldErrors.dateOfBirth}/>
                  </div>
                </Field>

                <Field label="Civil Status">
                  <select className={selectClass('civilStatus')} value={form.civilStatus ?? 'single'}
                    onChange={e => update({ civilStatus: e.target.value })}>
                    <option value="single">Single</option>
                    <option value="married">Married</option>
                    <option value="widowed">Widowed</option>
                    <option value="separated">Separated</option>
                    <option value="divorced">Divorced</option>
                  </select>
                </Field>

                <Field label="Mobile Number" error={touched.mobileNumber ? fieldErrors.mobileNumber : undefined}
                  hint="Format: 09XX XXX XXXX or +63 9XX XXX XXXX">
                  <div className="relative">
                    <input type="tel" maxLength={17} className={ic('mobileNumber')}
                      value={form.mobileNumber ?? ''} placeholder="09XX XXX XXXX"
                      onChange={e => {
                        const v = fmtMobile(e.target.value)
                        update({ mobileNumber: v }); revalidate('mobileNumber', v)
                      }}
                      onKeyDown={e => { if (!/[\d\s\+\-\(\)]/.test(e.key) && !['Backspace','Delete','ArrowLeft','ArrowRight','Tab'].includes(e.key)) e.preventDefault() }}
                      onBlur={e => touch('mobileNumber', e.target.value)}/>
                    <StatusIcon touched={!!touched.mobileNumber} error={fieldErrors.mobileNumber} filled={!!form.mobileNumber?.trim()}/>
                  </div>
                </Field>
              </div>
            </Section>

            {/* ── Section 3: Home Address ── */}
            <Section title="3. Home Address" desc="Your permanent residential address as registered with government records.">
              <div className="grid md:grid-cols-2 gap-5 mb-5">
                <Field label="Address Line 1" error={touched.addressLine1 ? fieldErrors.addressLine1 : undefined}
                  hint="House/Unit number and street name">
                  <div className="relative">
                    <input type="text" maxLength={100} className={ic('addressLine1')}
                      value={form.addressLine1 ?? ''} placeholder="123 Mabini St."
                      onChange={e => { update({ addressLine1: e.target.value }); revalidate('addressLine1', e.target.value) }}
                      onBlur={e => touch('addressLine1', e.target.value)}/>
                    <StatusIcon touched={!!touched.addressLine1} error={fieldErrors.addressLine1} filled={!!form.addressLine1?.trim()}/>
                  </div>
                  {form.addressLine1 && <div className="mt-1 text-right"><span className="font-mono text-[10px] text-white/20">{form.addressLine1.length}/100</span></div>}
                </Field>

                <Field label="Address Line 2" optional required={false} hint="Subdivision, building, floor (if applicable)">
                  <input type="text" maxLength={100} className={ic('addressLine2')}
                    value={form.addressLine2 ?? ''} placeholder="Brgy. San Lorenzo (optional)"
                    onChange={e => update({ addressLine2: e.target.value })}/>
                </Field>
              </div>

              <div className="grid md:grid-cols-3 gap-5">
                <Field label="Barangay" error={touched.barangay ? fieldErrors.barangay : undefined}>
                  <div className="relative">
                    <input type="text" maxLength={80} className={ic('barangay')}
                      value={form.barangay ?? ''} placeholder="Brgy. San Lorenzo"
                      onChange={e => { const v = toTitle(e.target.value); update({ barangay: v }); revalidate('barangay', v) }}
                      onBlur={e => touch('barangay', e.target.value)}/>
                    <StatusIcon touched={!!touched.barangay} error={fieldErrors.barangay} filled={!!form.barangay?.trim()}/>
                  </div>
                </Field>

                <Field label="City / Municipality" error={touched.city ? fieldErrors.city : undefined}>
                  <div className="relative">
                    <input type="text" maxLength={80} className={ic('city')}
                      value={form.city ?? ''} placeholder="Makati City"
                      onChange={e => { const v = toTitle(e.target.value); update({ city: v }); revalidate('city', v) }}
                      onBlur={e => touch('city', e.target.value)}/>
                    <StatusIcon touched={!!touched.city} error={fieldErrors.city} filled={!!form.city?.trim()}/>
                  </div>
                </Field>

                <Field label="Province / Region" error={touched.province ? fieldErrors.province : undefined}>
                  <div className="relative">
                    <input type="text" list="ph-provinces" maxLength={80} className={ic('province')}
                      value={form.province ?? ''} placeholder="Metro Manila"
                      onChange={e => { update({ province: e.target.value }); revalidate('province', e.target.value) }}
                      onBlur={e => touch('province', e.target.value)}/>
                    <StatusIcon touched={!!touched.province} error={fieldErrors.province} filled={!!form.province?.trim()}/>
                  </div>
                </Field>
              </div>
            </Section>

            {/* ── Section 4: Employment & Financials ── */}
            <Section title="4. Employment & Financials" desc="This information is used to assess your repayment capacity.">
              <div className="grid md:grid-cols-2 gap-5 mb-5">
                <Field label="Employment Type">
                  <select className={selectClass('employmentType')} value={form.employmentType ?? 'employed_private'}
                    onChange={e => update({ employmentType: e.target.value })}>
                    <option value="employed_private">Employed — Private Sector</option>
                    <option value="employed_government">Employed — Government</option>
                    <option value="self_employed">Self-employed / Freelance</option>
                    <option value="business_owner">Business Owner</option>
                    <option value="ofw">OFW (Overseas Filipino Worker)</option>
                    <option value="retired">Retired</option>
                  </select>
                </Field>

                <Field label="Employer / Business Name" error={touched.employerName ? fieldErrors.employerName : undefined}>
                  <div className="relative">
                    <input type="text" maxLength={100} className={ic('employerName')}
                      value={form.employerName ?? ''} placeholder="Company Inc."
                      onChange={e => { update({ employerName: e.target.value }); revalidate('employerName', e.target.value) }}
                      onBlur={e => touch('employerName', e.target.value)}/>
                    <StatusIcon touched={!!touched.employerName} error={fieldErrors.employerName} filled={!!form.employerName?.trim()}/>
                  </div>
                </Field>
              </div>

              <div className="grid md:grid-cols-2 gap-5">
                <Field label="Monthly Income (₱)" error={touched.monthlyIncome ? fieldErrors.monthlyIncome : undefined}
                  hint="Gross income before taxes and deductions">
                  <div className="relative">
                    <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm text-white/40">₱</span>
                    <input type="text" inputMode="numeric" maxLength={15}
                      className={ic('monthlyIncome') + ' !pl-8'}
                      value={incomeDisplay} placeholder="50,000"
                      onChange={e => {
                        const raw = e.target.value.replace(/\D/g, '')
                        const display = raw ? parseInt(raw, 10).toLocaleString('en-PH') : ''
                        setIncomeDisplay(display)
                        update({ monthlyIncome: raw })
                        revalidate('monthlyIncome', raw)
                      }}
                      onBlur={() => touch('monthlyIncome', form.monthlyIncome)}/>
                    <StatusIcon touched={!!touched.monthlyIncome} error={fieldErrors.monthlyIncome} filled={!!form.monthlyIncome}/>
                  </div>
                  {form.monthlyIncome && !fieldErrors.monthlyIncome && (
                    <p className="mt-1.5 text-[11px] text-white/30">Annual: ₱{(parseInt(form.monthlyIncome as string) * 12).toLocaleString('en-PH')}</p>
                  )}
                </Field>

                <Field label="Years at Current Job" error={touched.yearsAtJob ? fieldErrors.yearsAtJob : undefined}
                  hint="Use decimals for months, e.g. 0.5 = 6 months">
                  <div className="relative">
                    <input type="number" min={0} max={50} step={0.5}
                      className={ic('yearsAtJob') + ' [appearance:textfield]'}
                      value={form.yearsAtJob ?? ''} placeholder="2.5"
                      onKeyDown={e => { if (['-','e','E','+'].includes(e.key)) e.preventDefault() }}
                      onChange={e => {
                        const raw = e.target.value
                        if (parseFloat(raw) > 50) return
                        update({ yearsAtJob: raw }); revalidate('yearsAtJob', raw)
                      }}
                      onBlur={e => touch('yearsAtJob', e.target.value)}/>
                    <span className="pointer-events-none absolute right-10 top-1/2 -translate-y-1/2 text-xs text-white/25">yrs</span>
                    <StatusIcon touched={!!touched.yearsAtJob} error={fieldErrors.yearsAtJob} filled={!!form.yearsAtJob}/>
                  </div>
                </Field>
              </div>
            </Section>

            {/* ── Section 5: Verification & Consents ── */}
            <Section title="5. Verification & Consents" desc="Required for compliance with RA 10173 (Data Privacy Act of 2012) and BSP regulations.">
              <div className="grid md:grid-cols-2 gap-5 mb-8">
                <Field label="Primary ID Type">
                  <select className={selectClass('idType')} value={form.idType ?? 'philsys_id'}
                    onChange={e => { update({ idType: e.target.value, idNumber: '' }); setTouched(p => ({ ...p, idNumber: false })) }}>
                    <option value="philsys_id">PhilSys / National ID</option>
                    <option value="passport">Philippine Passport</option>
                    <option value="drivers_license">Driver's License (LTO)</option>
                    <option value="umid">UMID (SSS / GSIS)</option>
                    <option value="sss_id">SSS ID</option>
                    <option value="postal_id">Postal ID</option>
                    <option value="other">Other Valid Government ID</option>
                  </select>
                </Field>

                <Field label="ID Number" error={touched.idNumber ? fieldErrors.idNumber : undefined}
                  hint={`Format: ${idPlaceholder(form.idType ?? 'philsys_id')}`}>
                  <div className="relative">
                    <input type="text" className={`${ic('idNumber', true)} font-mono`}
                      value={form.idNumber ?? ''} placeholder={idPlaceholder(form.idType ?? 'philsys_id')}
                      onChange={e => {
                        const v = fmtId(e.target.value, form.idType ?? 'philsys_id')
                        update({ idNumber: v }); revalidate('idNumber', v)
                      }}
                      onBlur={e => touch('idNumber', e.target.value)}/>
                    <StatusIcon touched={!!touched.idNumber} error={fieldErrors.idNumber} filled={!!form.idNumber?.trim()}/>
                  </div>
                </Field>
              </div>

              <div className="space-y-3">
                {[
                  {
                    key: 'dataPrivacyConsent' as const,
                    title: 'Data Privacy Consent',
                    body: 'I authorize LenditBe to collect, store, and process my personal and identification information solely for the purpose of loan origination, identity verification, and account management in compliance with RA 10173.',
                  },
                  {
                    key: 'creditCheckConsent' as const,
                    title: 'Credit Assessment Authorization',
                    body: 'I authorize LenditBe to verify my employment, income, and identification details and to conduct a credit assessment inquiry for the purpose of evaluating my loan application.',
                  },
                ].map(({ key, title, body }) => (
                  <label key={key} className="flex items-start gap-4 p-5 rounded-xl cursor-pointer transition-all duration-200"
                    style={{ border: `1px solid ${form[key] ? 'rgba(59,130,246,0.25)' :consentTouched ? 'rgba(239,68,68,0.35)'   // ← red when untouched after submit
  : 'rgba(255,255,255,0.06)'}`, background: form[key] ? 'rgba(59,130,246,0.04)' : 'rgba(255,255,255,0.02)' }}>
                    <input type="checkbox" className="checkbox-custom mt-0.5"
                      checked={form[key] ?? false} onChange={e => {
                        update({ [key]: e.target.checked });
                        setConsentTouched(true);
                      }}/>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-sm font-semibold text-white">{title}</span>
                        {form[key] && <span className="text-[10px] font-mono text-blue-400/70 bg-blue-500/10 px-1.5 py-0.5 rounded">Agreed</span>}
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">{body}</p>
                    </div>
                  </label>
                ))}
              </div>
            </Section>

            {/* ── Submit row ── */}
            <div className="pt-6 mt-8 flex flex-col sm:flex-row items-center justify-between gap-4" style={{ borderTop: `1px solid ${CARD_BORDER}` }}>
              <div className="flex flex-col gap-1">
                <span className="text-xs text-slate-500 font-mono flex items-center gap-2">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                  AES-256 ENCRYPTED SUBMISSION
                </span>
                {formProgress < 100 && (
                  <span className="text-[11px] text-white/25 font-mono">{formProgress}% complete — {18 - Math.round(formProgress / 100 * 18)} fields remaining</span>
                )}
              </div>
              <button type="submit" disabled={submitting || isScanning}
                className="btn-primary transition-all duration-300 inline-flex items-center gap-2 px-8 py-3.5 rounded-xl text-sm font-bold text-white disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                style={{ background: 'linear-gradient(135deg,#1d4ed8,#3b82f6)', boxShadow: '0 4px 20px -4px rgba(59,130,246,0.4)' }}>
                {submitting ? (
                  <><svg className="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg> Processing…</>
                ) : isScanning ? 'Awaiting Scan…' : 'Submit Application →'}
              </button>
            </div>

          </form>
        </main>
      </div>
    </>
  )
}