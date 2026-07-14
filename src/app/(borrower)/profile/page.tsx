// src/app/home/profile/page.tsx
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Fraunces, JetBrains_Mono } from 'next/font/google'
import { hasPasskeySetup } from '@/app/actions/biometric'
import { hasPinSetup } from '@/app/actions/pin'

const fraunces = Fraunces({ subsets: ['latin'], weight: ['500', '600'], variable: '--font-display' })
const mono = JetBrains_Mono({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-mono' })

// Same tier config as the home page — kept identical so the card face matches
// exactly wherever it appears.
const TIERS = [
  {
    name: 'Starter', min: 0, max: 10000,
    gradient: 'linear-gradient(135deg, #1c1f2e 0%, #2b2f45 45%, #1a1d2b 100%)',
    accent: '#8FA9F5', textOnCard: '#f4f5fb',
  },
  {
    name: 'Silver', min: 10000, max: 30000,
    gradient: 'linear-gradient(135deg, #3a3f4b 0%, #6b7280 45%, #33363f 100%)',
    accent: '#E4E7EC', textOnCard: '#ffffff',
  },
  {
    name: 'Gold', min: 30000, max: 60000,
    gradient: 'linear-gradient(135deg, #2e2410 0%, #6b4f14 45%, #241b0a 100%)',
    accent: '#F3D27A', textOnCard: '#fff8e6',
  },
  {
    name: 'Platinum', min: 60000, max: 100000,
    gradient: 'linear-gradient(135deg, #061f1c 0%, #0d3d36 45%, #04120f 100%)',
    accent: '#3ED9BE', textOnCard: '#eafffb',
  },
] as const

function getTier(limit: number) {
  const idx = TIERS.findIndex(t => limit >= t.min && limit < t.max)
  return idx === -1 ? TIERS[TIERS.length - 1] : TIERS[idx]
}

const civilStatusLabel: Record<string, string> = {
  single: 'Single', married: 'Married', widowed: 'Widowed', separated: 'Separated', divorced: 'Divorced',
}
const employmentTypeLabel: Record<string, string> = {
  employed_private: 'Employed — Private sector', employed_government: 'Employed — Government',
  self_employed: 'Self-employed', business_owner: 'Business owner', ofw: 'OFW', unemployed: 'Unemployed',
}
const idTypeLabel: Record<string, string> = {
  philsys_id: 'PhilSys / National ID (PhilID)', passport: 'Passport', drivers_license: "Driver's License",
  umid: 'UMID', sss_id: 'SSS ID', postal_id: 'Postal ID', voters_id: "Voter's ID",
  prc_id: 'PRC ID', tin_id: 'TIN ID', other: 'Other',
}

export default async function ProfilePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: borrower } = await supabase
    .from('borrowers')
    .select('*')
    .eq('profile_id', user.id)
    .single()

  if (!borrower) redirect('/register')

  const [{ data: primaryId }, { data: consents }, hasPasskey, hasPin] = await Promise.all([
    supabase
      .from('borrower_ids')
      .select('id_type, id_number, issuing_authority, expiry_date')
      .eq('borrower_id', borrower.id)
      .eq('is_primary', true)
      .maybeSingle(),
    supabase
      .from('borrower_consents')
      .select('consent_type, agreed, agreed_at')
      .eq('borrower_id', borrower.id),
    hasPasskeySetup(),
    hasPinSetup(),
  ])

  const tier = getTier(borrower.credit_limit ?? 0)
  const cardholderName = `${borrower.first_name} ${borrower.last_name}`.toUpperCase()
  const last4 = borrower.card_number ? borrower.card_number.slice(-4) : '----'
  const memberSince = new Date(borrower.created_at).toLocaleDateString('en-PH', { month: 'long', year: 'numeric' })

  const dataPrivacy = consents?.find(c => c.consent_type === 'data_privacy')
  const creditCheck = consents?.find(c => c.consent_type === 'credit_check')

  const fullAddress = [
    borrower.address_line1,
    borrower.address_line2,
    borrower.barangay,
    borrower.city,
    borrower.province,
    borrower.postal_code,
  ].filter(Boolean).join(', ')

  const quickLoginEnabled = hasPasskey || hasPin

  return (
    <div className={`${fraunces.variable} ${mono.variable} max-w-3xl mx-auto`}>
      {/* Header */}
      <div className="mb-6">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#146B5C] dark:text-[#3ED9BE] mb-1.5">
          Your Account
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white" style={{ fontFamily: 'var(--font-display)' }}>
          Profile
        </h1>
      </div>

      {/* Identity card — same face as the home hero, minimal version */}
      <div
        className="rounded-2xl p-8 relative overflow-hidden shadow-xl mb-6"
        style={{ background: tier.gradient, color: tier.textOnCard }}
      >
        <div
          className="absolute inset-0 opacity-[0.06] pointer-events-none mix-blend-overlay"
          style={{
            backgroundImage:
              'url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%27120%27 height=%27120%27%3E%3Cfilter id=%27n%27%3E%3CfeTurbulence type=%27fractalNoise%27 baseFrequency=%270.9%27 numOctaves=%272%27/%3E%3C/filter%3E%3Crect width=%27100%25%27 height=%27100%25%27 filter=%27url(%23n)%27/%3E%3C/svg%3E")',
          }}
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
                {tier.name}
              </span>
            </div>
            <span className="text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: tier.accent }}>
              Lend IT Be
            </span>
          </div>

          <p className="font-mono text-2xl font-semibold tracking-wide">{cardholderName}</p>
          <p className="text-[13px] opacity-70 mt-1">{borrower.email}</p>

          <div className="mt-6 flex items-center justify-between">
            <p className="font-mono text-[13px] tracking-[0.25em] opacity-70">
              •••• •••• •••• {last4}
            </p>
            <p className="text-[11px] tracking-widest opacity-60 uppercase">
              Member since {memberSince}
            </p>
          </div>
        </div>
      </div>

      {/* KYC status strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-6">
        <div className="rounded-2xl p-6 border border-slate-200/70 dark:border-white/[0.06] bg-[var(--surface)] shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-500 dark:text-neutral-500 mb-3">
            Verification Status
          </p>
          <div className="flex items-center gap-2">
            <span className={`w-2.5 h-2.5 rounded-full ${borrower.kyc_verified ? 'bg-[#146B5C] dark:bg-[#3ED9BE]' : 'bg-[#C9A227]'}`} />
            <p className="text-lg font-bold text-slate-900 dark:text-white">
              {borrower.kyc_verified ? 'Verified' : 'Pending Verification'}
            </p>
          </div>
          {borrower.kyc_verified_at && (
            <p className="text-[13px] text-slate-500 dark:text-neutral-400 mt-1">
              Verified {new Date(borrower.kyc_verified_at).toLocaleDateString('en-PH', { month: 'long', day: 'numeric', year: 'numeric' })}
            </p>
          )}
        </div>

        <div className="rounded-2xl p-6 border border-slate-200/70 dark:border-white/[0.06] bg-[var(--surface)] shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-500 dark:text-neutral-500 mb-3">
            Current Credit Limit
          </p>
          <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
            ₱{(borrower.credit_limit ?? 0).toLocaleString('en-PH')}
          </p>
          <p className="text-[13px] text-slate-500 dark:text-neutral-400 mt-1">{tier.name} tier</p>
        </div>
      </div>

      {/* Security — permanent home for biometrics/PIN setup */}
      <div className="rounded-2xl bg-white dark:bg-white/[0.02] border border-slate-200 dark:border-white/[0.05] shadow-sm mb-5">
        <div
          className="h-3 w-full bg-slate-50 dark:bg-[#030303]"
          style={{
            backgroundImage: 'radial-gradient(circle at 10px 0, transparent 9px, var(--tw-receipt-bg, #fff) 9px)',
            backgroundSize: '20px 20px', backgroundRepeat: 'repeat-x',
          }}
        />
        <div className="px-7 py-5 border-b border-dashed border-slate-200 dark:border-white/[0.08] flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-wide">Security</h2>
        </div>
        <div className="px-7 py-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${quickLoginEnabled ? 'bg-[#146B5C] dark:bg-[#3ED9BE]' : 'bg-slate-300 dark:bg-neutral-700'}`} />
            <div>
              <p className="text-[14px] font-semibold text-slate-900 dark:text-white">Quick sign-in</p>
              <p className="text-[13px] text-slate-500 dark:text-neutral-400">
                {quickLoginEnabled
                  ? `Enabled${hasPasskey && hasPin ? ' — biometrics & PIN' : hasPasskey ? ' — biometrics' : ' — PIN'}`
                  : 'Not set up — sign in faster with Face ID, fingerprint, or a PIN'}
              </p>
            </div>
          </div>
          <Link
            href="/security"
            className="flex-shrink-0 px-4 py-2 rounded-xl text-[13px] font-bold text-[#146B5C] dark:text-[#3ED9BE] border border-[#146B5C]/30 dark:border-[#3ED9BE]/30 hover:bg-[#146B5C]/5 dark:hover:bg-[#3ED9BE]/5 transition-colors whitespace-nowrap"
          >
            {quickLoginEnabled ? 'Manage' : 'Set up'}
          </Link>
        </div>
      </div>

      {/* Personal details — receipt styled, matches ledger sections elsewhere in the app */}
      <ReceiptSection title="Personal Details">
        <Row label="Full name" value={`${borrower.first_name} ${borrower.middle_name ? borrower.middle_name + ' ' : ''}${borrower.last_name}${borrower.suffix ? ' ' + borrower.suffix : ''}`} />
        <Row label="Date of birth" value={borrower.date_of_birth ? new Date(borrower.date_of_birth).toLocaleDateString('en-PH', { month: 'long', day: 'numeric', year: 'numeric' }) : '—'} />
        <Row label="Civil status" value={civilStatusLabel[borrower.civil_status] ?? borrower.civil_status ?? '—'} />
        <Row label="Mobile number" value={borrower.mobile_number ?? '—'} />
        <Row label="Email" value={borrower.email ?? '—'} last />
      </ReceiptSection>

      <ReceiptSection title="Address">
        <Row label="Full address" value={fullAddress || '—'} last />
      </ReceiptSection>

      <ReceiptSection title="Employment">
        <Row label="Employment type" value={employmentTypeLabel[borrower.employment_type] ?? borrower.employment_type ?? '—'} />
        <Row label="Employer / business" value={borrower.employer_name ?? '—'} />
        <Row label="Monthly income" value={borrower.monthly_income ? `₱${Number(borrower.monthly_income).toLocaleString('en-PH')}` : '—'} />
        <Row label="Years at job" value={borrower.years_at_job ? String(borrower.years_at_job) : '—'} last />
      </ReceiptSection>

      <ReceiptSection title="Identification">
        <Row label="ID type" value={primaryId ? (idTypeLabel[primaryId.id_type] ?? primaryId.id_type) : '—'} />
        <Row label="ID number" value={primaryId?.id_number ?? '—'} />
        <Row label="Issuing authority" value={primaryId?.issuing_authority ?? '—'} />
        <Row label="Expiry date" value={primaryId?.expiry_date ? new Date(primaryId.expiry_date).toLocaleDateString('en-PH', { month: 'long', day: 'numeric', year: 'numeric' }) : '—'} last />
      </ReceiptSection>

      <ReceiptSection title="Consent & Legal">
        <Row label="Data privacy consent" value={dataPrivacy?.agreed ? 'Agreed' : 'Not on file'} valueClass={dataPrivacy?.agreed ? 'text-[#146B5C] dark:text-[#3ED9BE]' : 'text-[#A23B2E] dark:text-[#F0897A]'} />
        <Row label="Credit assessment authorization" value={creditCheck?.agreed ? 'Agreed' : 'Not on file'} valueClass={creditCheck?.agreed ? 'text-[#146B5C] dark:text-[#3ED9BE]' : 'text-[#A23B2E] dark:text-[#F0897A]'} last />
      </ReceiptSection>
    </div>
  )
}

function ReceiptSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-white dark:bg-white/[0.02] border border-slate-200 dark:border-white/[0.05] shadow-sm mb-5">
      <div
        className="h-3 w-full bg-slate-50 dark:bg-[#030303]"
        style={{
          backgroundImage: 'radial-gradient(circle at 10px 0, transparent 9px, var(--tw-receipt-bg, #fff) 9px)',
          backgroundSize: '20px 20px', backgroundRepeat: 'repeat-x',
        }}
      />
      <div className="px-7 py-5 border-b border-dashed border-slate-200 dark:border-white/[0.08]">
        <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-wide">{title}</h2>
      </div>
      <div className="px-7 py-2">
        {children}
      </div>
    </div>
  )
}

function Row({ label, value, last, valueClass }: { label: string; value: string; last?: boolean; valueClass?: string }) {
  return (
    <div className={`flex items-baseline gap-2 py-3 ${!last ? 'border-b border-dashed border-slate-100 dark:border-white/[0.06]' : ''}`}>
      <span className="text-[14px] text-slate-600 dark:text-neutral-400 whitespace-nowrap">{label}</span>
      <span className="flex-1 border-b border-dotted border-slate-300 dark:border-white/15 translate-y-[-3px]" />
      <span className={`font-mono text-[14px] font-semibold text-right ${valueClass ?? 'text-slate-900 dark:text-white'}`}>
        {value}
      </span>
    </div>
  )
}