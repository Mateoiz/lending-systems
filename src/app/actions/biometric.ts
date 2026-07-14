// src/app/actions/biometric.ts
'use server'

import { createClient } from '@/lib/supabase/server'
import { getRpConfig } from '@/lib/webauthn'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from '@simplewebauthn/server'
import type {
  RegistrationResponseJSON,
  AuthenticationResponseJSON,
} from '@simplewebauthn/server'

const CHALLENGE_COOKIE = 'wa_challenge'
const DEVICE_COOKIE = 'qlogin'          // non-secret: "this browser has quick-login set up"
const UNLOCK_COOKIE = 'session_unlocked'

// ---------- Registration (setting up a passkey while already logged in) ----------

export async function startPasskeyRegistration() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: existing } = await supabase
    .from('webauthn_credentials')
    .select('credential_id')
    .eq('profile_id', user.id)

  const { rpName, rpID } = await getRpConfig()

  const options = await generateRegistrationOptions({
    rpName,
    rpID,
    userID: new TextEncoder().encode(user.id),
    userName: user.email ?? 'borrower',
    attestationType: 'none',
    excludeCredentials: (existing ?? []).map(c => ({ id: c.credential_id })),
    authenticatorSelection: {
      residentKey: 'preferred',
      userVerification: 'required', // forces Face ID / fingerprint / device PIN
    },
  })

const cookieStore = await cookies()
  cookieStore.set(CHALLENGE_COOKIE, options.challenge, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 300,
    path: '/',
  })

  return options
}

export async function verifyPasskeyRegistration(
  response: RegistrationResponseJSON,
  deviceLabel: string
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not signed in.' }

  const cookieStore = await cookies()
  const expectedChallenge = cookieStore.get(CHALLENGE_COOKIE)?.value
  if (!expectedChallenge) return { error: 'Registration expired. Please try again.' }

  const { rpID, origin } = await getRpConfig()

  let verification
  try {
    verification = await verifyRegistrationResponse({
      response,
      expectedChallenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
    })
  } catch (e) {
    return { error: 'Could not verify device. Please try again.' }
  }

  if (!verification.verified || !verification.registrationInfo) {
    return { error: 'Verification failed.' }
  }

  const { credential } = verification.registrationInfo

  const { error } = await supabase.from('webauthn_credentials').insert({
    profile_id: user.id,
    credential_id: credential.id,
    public_key: Buffer.from(credential.publicKey).toString('base64url'),
    counter: credential.counter,
    device_label: deviceLabel || 'This device',
    transports: response.response.transports ?? [],
  })

  if (error) return { error: 'Could not save passkey.' }

  cookieStore.delete(CHALLENGE_COOKIE)
cookieStore.set(DEVICE_COOKIE, '1', {
  httpOnly: false,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  maxAge: 60 * 60 * 24 * 365,
  path: '/',
})

  return { success: true }
}

// ---------- Authentication (the "quick unlock" screen) ----------

export async function startPasskeyLogin() {
  const { rpID } = await getRpConfig()

  const options = await generateAuthenticationOptions({
    rpID,
    userVerification: 'required',
    // allowCredentials omitted on purpose: with resident keys the browser
    // shows the account picker itself, which supports multiple borrowers per device.
  })

  const cookieStore = await cookies()
  cookieStore.set(DEVICE_COOKIE, '1', {
    httpOnly: false,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 365,
    path: '/',
  })

  return options
}

export async function verifyPasskeyLogin(response: AuthenticationResponseJSON) {
  const cookieStore = await cookies()
  const expectedChallenge = cookieStore.get(CHALLENGE_COOKIE)?.value
  if (!expectedChallenge) return { error: 'Unlock expired. Please try again.' }

  // IMPORTANT: this must use a client that can read the credential row without
  // already being "unlocked" — the underlying Supabase session is still valid
  // even while app-locked, so normal RLS via the session cookie works fine.
  const supabase = await createClient()

  const { data: cred } = await supabase
    .from('webauthn_credentials')
    .select('*')
    .eq('credential_id', response.id)
    .single()

  if (!cred) return { error: 'Passkey not recognized.' }

  const { rpID, origin } = await getRpConfig()

  let verification
  try {
    verification = await verifyAuthenticationResponse({
      response,
      expectedChallenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      credential: {
        id: cred.credential_id,
        publicKey: Buffer.from(cred.public_key, 'base64url'),
        counter: cred.counter,
        transports: cred.transports ?? undefined,
      },
    })
  } catch {
    return { error: 'Could not verify passkey.' }
  }

  if (!verification.verified) return { error: 'Verification failed.' }

  await supabase
    .from('webauthn_credentials')
    .update({ counter: verification.authenticationInfo.newCounter, last_used_at: new Date().toISOString() })
    .eq('id', cred.id)

  cookieStore.delete(CHALLENGE_COOKIE)
  cookieStore.set(DEVICE_COOKIE, '1', {
    httpOnly: false,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 365,
    path: '/',
  })

  return { success: true }
}


// ---------- Status check (used by the Profile page + post-login prompt) ----------

export async function hasPasskeySetup(): Promise<boolean> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return false
  const { data } = await supabase
    .from('webauthn_credentials')
    .select('id')
    .eq('profile_id', user.id)
    .limit(1)
  return !!data && data.length > 0
}