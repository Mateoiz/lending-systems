// src/app/actions/pin.ts
'use server'

import { createClient } from '@/lib/supabase/server'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import bcrypt from 'bcryptjs'

const DEVICE_COOKIE = 'qlogin'
const UNLOCK_COOKIE = 'session_unlocked'
const MAX_ATTEMPTS = 5
const LOCKOUT_MINUTES = 15

function isValidPin(pin: string) {
  return /^\d{4,6}$/.test(pin)
}

export async function setPin(pin: string, confirmPin: string) {
  if (!isValidPin(pin)) return { error: 'PIN must be 4–6 digits.' }
  if (pin !== confirmPin) return { error: 'PINs do not match.' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const pin_hash = await bcrypt.hash(pin, 12)

  const { error } = await supabase
    .from('borrower_pins')
    .upsert({ profile_id: user.id, pin_hash, failed_attempts: 0, locked_until: null, updated_at: new Date().toISOString() })

  if (error) return { error: 'Could not save PIN.' }

  const cookieStore = await cookies()
cookieStore.set(DEVICE_COOKIE, '1', {
  httpOnly: false,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  maxAge: 60 * 60 * 24 * 365,
  path: '/',
})
  return { success: true }
}

export async function verifyPin(pin: string) {
  if (!isValidPin(pin)) return { error: 'Enter your PIN.' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Session expired. Please sign in again.' }

  const { data: row } = await supabase
    .from('borrower_pins')
    .select('*')
    .eq('profile_id', user.id)
    .single()

  if (!row) return { error: 'No PIN set up for this account.' }

  if (row.locked_until && new Date(row.locked_until) > new Date()) {
    const mins = Math.ceil((new Date(row.locked_until).getTime() - Date.now()) / 60000)
    return { error: `Too many attempts. Try again in ${mins} min, or use your password.` }
  }

  const valid = await bcrypt.compare(pin, row.pin_hash)

  if (!valid) {
    const attempts = row.failed_attempts + 1
    const locked_until = attempts >= MAX_ATTEMPTS
      ? new Date(Date.now() + LOCKOUT_MINUTES * 60000).toISOString()
      : null

    await supabase
      .from('borrower_pins')
      .update({ failed_attempts: attempts, locked_until })
      .eq('profile_id', user.id)

    return locked_until
      ? { error: `Too many attempts. Try again in ${LOCKOUT_MINUTES} min, or use your password.` }
      : { error: `Incorrect PIN. ${MAX_ATTEMPTS - attempts} attempt(s) left.` }
  }

  await supabase
    .from('borrower_pins')
    .update({ failed_attempts: 0, locked_until: null })
    .eq('profile_id', user.id)

const cookieStore = await cookies()
  cookieStore.set(UNLOCK_COOKIE, '1', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  })

  return { success: true }
}

export async function hasPinSetup(): Promise<boolean> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return false
  const { data } = await supabase.from('borrower_pins').select('profile_id').eq('profile_id', user.id).single()
  return !!data
}

// Called when the user taps "Maybe later" on the post-login prompt, so we
// don't nag them again every time they sign in.
export async function dismissQuickLoginPrompt() {
  const cookieStore = await cookies()
  cookieStore.set('qlogin_prompt_dismissed', '1', {
    httpOnly: false,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 30,
    path: '/',
  })
}