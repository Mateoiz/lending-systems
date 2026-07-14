'use server'

import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'

const UNLOCK_COOKIE = 'session_unlocked'

export async function login(formData: FormData) {
  const supabase = await createClient()

  const { error } = await supabase.auth.signInWithPassword({
    email: formData.get('email') as string,
    password: formData.get('password') as string,
  })

  if (error) {
    redirect('/login?error=invalid_credentials')
  }

const cookieStore = await cookies()
  cookieStore.set(UNLOCK_COOKIE, '1', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  })

  redirect('/dashboard')
}

export async function register(formData: FormData) {
  const supabase = await createClient()

  const email = formData.get('email') as string
  const password = formData.get('password') as string
  const confirmPassword = formData.get('confirmPassword') as string
  const fullName = formData.get('fullName') as string

  if (password !== confirmPassword) {
    redirect('/register?error=password_mismatch')
  }

  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName },
    },
  })

  if (error) {
    if (error.message.includes('already registered')) {
      redirect('/register?error=email_taken')
    }
    redirect('/register?error=signup_failed')
  }

  redirect('/register?success=check_email')
}

export async function logout() {
  const supabase = await createClient()
  await supabase.auth.signOut()

  const cookieStore = await cookies()
  cookieStore.delete('session_unlocked')
  cookieStore.delete('qlogin')

  redirect('/login')
}

// Explicit "lock" — e.g. a "Lock" button in the account menu, without signing out
// of Supabase entirely. Next visit will show the Quick Unlock screen.
export async function lockSession() {
  const cookieStore = await cookies()
  cookieStore.delete('session_unlocked')
  redirect('/login?locked=1')
}