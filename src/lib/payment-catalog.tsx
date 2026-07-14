// src/lib/payment-catalog.tsx
'use client'

import { useState } from 'react'

export const BANKS = [
  { name: 'BDO Unibank', logo: 'https://play-lh.googleusercontent.com/J32g11YdQXOuOgOJtU9Qh-kyEFWUkkJhEphuKoVoLQE-QwRkUT0bJBocRo1PmrYrau9wmXkuhDOULWxkW40g=w240-h480-rw' },
  { name: 'Bank of the Philippine Islands (BPI)', logo: 'https://play-lh.googleusercontent.com/AVs6Ef9Wdj1mO5wOI4xQCZHBy5D-DFFK1s2giolpK-VOwTfwVYqspbTVyjdMFZhKUFu0-lf5F177GCW41_TDZjk' },
  { name: 'Metrobank', logo: 'https://pbs.twimg.com/profile_images/1831497442380148737/4p6Ng4tI_400x400.png' },
  { name: 'Landbank', logo: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTOknunbyQ8BgkR39BqwVDEYFkW-0D8nZ2F2T8Qkj_CaqcyXhUUGEXQ-q0&s=10' },
  { name: 'Security Bank', logo: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRmgimKHQRuQWT-1SW5AqNfmE6CXqPY0M36IghDkpmzBMUlZhRjFHwmN0M&s=10' },
  { name: 'UnionBank', logo: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR1FxCheWY0ukKJ7JjriS7PxF9iAqdbKTnZfgQBnEB36spZX0CI9TUQg0L-&s=10' },
  { name: 'RCBC', logo: 'https://upload.wikimedia.org/wikipedia/commons/f/ff/RCBC_logo.svg' },
  { name: 'China Bank', logo: 'https://play-lh.googleusercontent.com/iAA5bUIMGDWs4jZXIvEh4fjetkl2c_YoXNlJSLA9-o1LcdXilJmrIb4owR7wRW58B6-DNU6LWt4v1M-FCLbZ' },
  { name: 'EastWest Bank', logo: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTqNUTSwXTLCQ_8G57wvvoHtu6SrfxqH5KJyaT2jb-7Rkd9nzSWdrFN3yM&s=10' },
  { name: 'PSBank', logo: 'https://ecpay.com.ph/sites/default/files/2024-01/PHILIPPINE%20SAVING%20BANK%20%28PS%20BANK%29.jpeg' },
  { name: 'Maybank Philippines', logo: 'https://cdn.manilastandard.net/wp-content/uploads/2021/07/d857e_maybank.jpg' },
  { name: 'GoTyme Bank', logo: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRzYg6pZsjgF_jVJsqZdxOLeDc2SyqT5vJLU7jheIc2iq0Dw51X3s5QP4Jf&s=10' },
  { name: 'Maribank', logo: 'https://media.licdn.com/dms/image/v2/D560BAQEacTgZgWanjQ/company-logo_200_200/B56ZyITZyUIcAI-/0/1771813314229/maribankph_logo?e=2147483647&v=beta&t=8SsvpelIAqv5h-Fu7jCBYjbX9NjjKY75B-fGLVkBNgI' },
] as const

export const EWALLETS = [
  { key: 'gcash', label: 'GCash', method_type: 'gcash', logo: 'https://wp.logos-download.com/wp-content/uploads/2020/06/GCash_Logo.png?dl' },
  { key: 'maya', label: 'Maya', method_type: 'maya', logo: 'https://play-lh.googleusercontent.com/3mdCz6nV-lcuaaU4HQabMdm8gX3lhLSiAnhgXCx3OoUH49YxHC_JKfiwkJnz8jDdNwrFXkr5m9LiQ2WedRGlpA' },
  { key: 'shopeepay', label: 'ShopeePay', method_type: 'other_ewallet', logo: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQRn7pc8vo6lWaA_I0mcMnbIffipPFChLCbl5Rk0Imc17a2Dv4U9QLDjdE1&s=10' },
  { key: 'coinsph', label: 'Coins.ph', method_type: 'other_ewallet', logo: 'https://yt3.googleusercontent.com/TM65OSrKF-UnetmY3MYNrhoHDODFpF69cn-2cgVj6dRw2DzaLxA3uFtLEfHQc48XHtWqRmJFQbg=s900-c-k-c0x00ffffff-no-rj' },
] as const

export const METHOD_LABELS: Record<string, string> = {
  gcash: 'GCash', maya: 'Maya', bank_transfer: 'Bank Transfer', other_ewallet: 'E-Wallet',
}

const BANK_LOGO_MAP: Record<string, string> = Object.fromEntries(BANKS.map(b => [b.name, b.logo]))
const EWALLET_LOGO_MAP: Record<string, string> = Object.fromEntries(EWALLETS.map(w => [w.label, w.logo]))

export function logoFor(label: string): string | undefined {
  return BANK_LOGO_MAP[label] ?? EWALLET_LOGO_MAP[label]
}

export function arrivalTime(methodType: string) {
  if (methodType === 'gcash' || methodType === 'maya') return 'Instant'
  if (methodType === 'bank_transfer') return '1–2 banking days'
  return 'Within minutes'
}

export function initialsOf(name: string) {
  return name.split(' ').filter(w => /^[A-Za-z(]/.test(w)).slice(0, 2).map(w => w.replace('(', '')[0]).join('').toUpperCase()
}

export const BADGE_COLORS = ['#146B5C', '#3B5FCB', '#C9A227', '#A23B2E', '#7C5CBF', '#0E7490']
export function colorFor(name: string) {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash)
  return BADGE_COLORS[Math.abs(hash) % BADGE_COLORS.length]
}

export function WalletIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12V7H5a2 2 0 0 1 0-4h14v4" /><path d="M3 5v14a2 2 0 0 0 2 2h16v-5" /><path d="M18 12a2 2 0 0 0 0 4h4v-4Z" />
    </svg>
  )
}

export function LogoBadge({ label, size = 36 }: { label: string; size?: number }) {
  const [failed, setFailed] = useState(false)
  const logo = logoFor(label)
  const color = colorFor(label)

  if (!logo || failed) {
    return (
      <div
        className="rounded-lg flex items-center justify-center text-[11px] font-extrabold flex-shrink-0"
        style={{ width: size, height: size, background: `${color}1c`, color }}
      >
        {initialsOf(label)}
      </div>
    )
  }

  return (
    <div
      className="rounded-lg flex items-center justify-center flex-shrink-0 bg-white overflow-hidden border border-black/5"
      style={{ width: size, height: size }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={logo}
        alt={label}
        className="w-full h-full object-contain p-1"
        onError={() => setFailed(true)}
      />
    </div>
  )
}

export function MethodBadge({ type, bankName }: { type: string; bankName?: string | null }) {
  const label = bankName || METHOD_LABELS[type] || type
  return <LogoBadge label={label} size={36} />
}