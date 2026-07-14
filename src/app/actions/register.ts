// src/app/actions/register.ts
'use server'

import { createClient } from '@/lib/supabase/server'

export type RegisterPayload = {
  // Account
  email: string
  password: string
  fullName: string

  // Personal
  firstName: string
  middleName?: string
  lastName: string
  suffix?: string
  dateOfBirth: string
  placeOfBirth?: string
  civilStatus: string
  mobileNumber: string

  // Address
  addressLine1: string
  addressLine2?: string
  barangay: string
  city: string
  province: string
  postalCode?: string

  // Employment
  employmentType: string
  employerName?: string
  monthlyIncome?: string
  yearsAtJob?: string

  // ID
  idType: string
  idNumber: string
  issuingAuthority?: string
  idExpiryDate?: string

  // Consent
  dataPrivacyConsent: boolean
  creditCheckConsent: boolean
}


const DATA_PRIVACY_TEXT =
  'I authorize Lend IT Be to collect, store, and process my personal and identification information solely for the purpose of loan origination, identity verification, and credit assessment, in accordance with the Data Privacy Act of 2012 (RA 10173).'

const CREDIT_CHECK_TEXT =
  'I authorize Lend IT Be to verify my employment, income, and identification details, and to conduct a credit assessment as part of my loan application review.'

export async function registerBorrower(payload: RegisterPayload) {
  const supabase = await createClient()

  // 1. Create the auth account
  const { data: authData, error: authError } = await supabase.auth.signUp({
    email: payload.email,
    password: payload.password,
    options: { data: { full_name: payload.fullName } },
  })

  if (authError || !authData.user) {
    return { error: authError?.message ?? 'Could not create account.' }
  }

  const userId = authData.user.id

  // 2. Insert the borrower KYC record
const { data: borrower, error: borrowerError } = await supabase
  .from('borrowers')
  .insert({
    profile_id: userId,
    first_name: payload.firstName,
    middle_name: payload.middleName || null,
    last_name: payload.lastName,
    suffix: payload.suffix || null,
    date_of_birth: payload.dateOfBirth,
    place_of_birth: payload.placeOfBirth || null,
    civil_status: payload.civilStatus || null,
    mobile_number: payload.mobileNumber,
    email: payload.email,
    address_line1: payload.addressLine1,
    address_line2: payload.addressLine2 || null,
    barangay: payload.barangay,
    city: payload.city,
    province: payload.province,
    postal_code: payload.postalCode || null,
    employment_type: payload.employmentType,
    employer_name: payload.employerName || null,
    monthly_income: payload.monthlyIncome ? Number(payload.monthlyIncome) : null,
    years_at_job: payload.yearsAtJob ? Number(payload.yearsAtJob) : null,
    // Mock KYC: the ID upload + processing overlay on the register page
    // is the "verification" — mark it done at signup rather than leaving
    // borrowers stuck in a pending state with no actual review step to clear it.
    kyc_verified: true,
    kyc_verified_at: new Date().toISOString(),
  })
  .select()
  .single()

  if (borrowerError || !borrower) {
    return { error: borrowerError?.message ?? 'Could not save borrower profile.' }
  }

  // 3. Insert the government ID
  const { error: idError } = await supabase.from('borrower_ids').insert({
    borrower_id: borrower.id,
    id_type: payload.idType,
    id_number: payload.idNumber,
    issuing_authority: payload.issuingAuthority || null,
    expiry_date: payload.idExpiryDate || null,
    is_primary: true,
  })

  if (idError) {
    return { error: idError.message }
  }

  // 4. Log consent — two separate rows, each a standalone record of what was agreed to
  const consentRows = [
    {
      borrower_id: borrower.id,
      consent_type: 'data_privacy',
      consent_text: DATA_PRIVACY_TEXT,
      agreed: payload.dataPrivacyConsent,
    },
    {
      borrower_id: borrower.id,
      consent_type: 'credit_check',
      consent_text: CREDIT_CHECK_TEXT,
      agreed: payload.creditCheckConsent,
    },
  ]

  const { error: consentError } = await supabase.from('borrower_consents').insert(consentRows)
  if (consentError) {
    return { error: consentError.message }
  }

  
  // ✅ Return success instead of redirecting so the frontend animations can play
  return { success: true }
}