'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

// Explicit shared state type — both actions must return exactly this shape
// on every path, or useActionState's inference breaks in the client component.
export type WalletActionState = {
  error?: string
  success?: boolean
}

// ── Cash-out (withdraw to external account) ──────────────────────────────────
export async function requestCashOut(
  prevState: WalletActionState | null,
  formData: FormData
): Promise<WalletActionState> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Session expired. Please log in again.' }

  const { data: borrower } = await supabase
    .from('borrowers')
    .select('id')
    .eq('profile_id', user.id)
    .single()
  if (!borrower) return { error: 'Borrower profile not found.' }

  const amount = Number(formData.get('amount'))
  if (!amount || isNaN(amount) || amount < 100)
    return { error: 'Minimum withdrawal is ₱100.' }

  const { data: wallet } = await supabase
    .from('borrower_wallets')
    .select('id, balance')
    .eq('borrower_id', borrower.id)
    .single()

  if (!wallet || wallet.balance < amount)
    return { error: 'Insufficient wallet balance.' }

  const { error } = await supabase.rpc('debit_wallet_balance', {
    p_borrower_id:    borrower.id,
    p_amount:         amount,
    p_type:           'cash_out',
    p_reference_type: 'cash_out',
    p_note:           `Withdrawal to ${formData.get('destination') ?? 'external account'}`,
  })

  if (error) {
    console.error('Cash-out error:', error)
    return { error: 'Withdrawal failed. Please try again.' }
  }

  revalidatePath('/wallet')
  revalidatePath('/home')
  return { success: true }
}

// ── Pay loan from wallet ──────────────────────────────────────────────────────
export async function payLoanFromWallet(
  prevState: WalletActionState | null,
  formData: FormData
): Promise<WalletActionState> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Session expired.' }

  const { data: borrower } = await supabase
    .from('borrowers')
    .select('id')
    .eq('profile_id', user.id)
    .single()
  if (!borrower) return { error: 'Borrower profile not found.' }

  const loanId = formData.get('loan_id') as string
  const amount = Number(formData.get('amount'))

  if (!loanId) return { error: 'No loan selected.' }
  if (!amount || isNaN(amount) || amount <= 0) return { error: 'Invalid amount.' }

  const { data: loan } = await supabase
    .from('loans')
    .select('id, status, principal_amount')
    .eq('id', loanId)
    .eq('borrower_id', borrower.id)
    .single()

  if (!loan) return { error: 'Loan not found.' }
  if (!['active', 'overdue'].includes(loan.status))
    return { error: 'This loan cannot accept payments.' }

  const { error: rpcError } = await supabase.rpc('pay_loan_from_wallet', {
    p_borrower_id: borrower.id,
    p_loan_id: loanId,
    p_amount: amount,
  })

  if (rpcError) {
    console.error('Loan payment RPC error:', rpcError)
    return {
      error: rpcError.message.includes('Insufficient')
        ? 'Insufficient wallet balance.'
        : rpcError.message.includes('cannot accept payments')
        ? 'This loan cannot accept payments.'
        : 'Payment failed. Please try again.',
    }
  }

  revalidatePath('/wallet')
  revalidatePath('/home')
  revalidatePath('/loans')
  return { success: true }
}