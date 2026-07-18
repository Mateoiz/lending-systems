'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

const INTEREST_RATE = 3        // stored as 3 (%) in the DB
const RATE_DECIMAL  = 0.03     // used for math
const MIN_AMOUNT    = 500      // ₱500 minimum draw
const VALID_TERMS   = [3, 6, 12]

function calcAmortization(principal: number, rate: number, n: number) {
  // Diminishing-balance (reducing-balance) formula
  return (principal * rate * Math.pow(1 + rate, n)) / (Math.pow(1 + rate, n) - 1)
}

// ─── Shared auth helper ───────────────────────────────────────────────────────
// Avoids repeating the same three supabase calls in every action.
async function getAuthContext() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { supabase, user: null, borrower: null } as const

  const { data: borrower } = await supabase
    .from('borrowers')
    .select('id, credit_limit')
    .eq('profile_id', user.id)
    .single()

  return { supabase, user, borrower } as const
}


// ─── 1. Loan Application ──────────────────────────────────────────────────────
export type SubmitLoanState = {
  error?: string
  success?: boolean
  amount?: number
  disbursementMethod?: string
} | null

export async function submitLoan(
  prevState: SubmitLoanState,
  formData: FormData
): Promise<SubmitLoanState> {
  const { supabase, user, borrower } = await getAuthContext()

  if (!user)     return { error: 'Your session has expired. Please log in again.' }
  if (!borrower) return { error: 'Borrower profile not found.' }

  // ── Available credit check ─────────────────────────────────────────────────
  const { data: activeLoans } = await supabase
    .from('loans')
    .select('principal_amount')
    .eq('borrower_id', borrower.id)
    .in('status', ['active', 'overdue'])

  const usedCredit      = activeLoans?.reduce((s, l) => s + Number(l.principal_amount), 0) ?? 0
  const availableCredit = Math.max(0, (borrower.credit_limit ?? 10_000) - usedCredit)

  // ── Parse & validate form fields ──────────────────────────────────────────
  const amount          = Number(formData.get('amount'))
  const term            = Number(formData.get('term'))
  const payoutSelection = (formData.get('payoutMethodId') as string | null) ?? 'wallet'
  const newPayoutRaw    = formData.get('newPayout') as string | null

  if (!amount || isNaN(amount) || amount < MIN_AMOUNT)
    return { error: `Minimum draw amount is ₱${MIN_AMOUNT.toLocaleString('en-PH')}.` }
  if (amount > availableCredit)
    return { error: `Amount exceeds your available credit of ₱${availableCredit.toLocaleString('en-PH')}.` }
  if (!VALID_TERMS.includes(term))
    return { error: 'Invalid loan term selected.' }

  // ── Resolve payout method ──────────────────────────────────────────────────
  let payoutMethodId: string | null      = null
  let disbursementMethod                  = 'lend_it_be_wallet'

  if (payoutSelection !== 'wallet') {
    if (payoutSelection === 'new' && newPayoutRaw) {
      const newPayout = JSON.parse(newPayoutRaw)
      if (!newPayout.account_name || !newPayout.account_number)
        return { error: 'Please complete the new payout method details.' }

      const { data: created, error: payoutError } = await supabase
        .from('borrower_payout_methods')
        .insert({ borrower_id: borrower.id, ...newPayout })
        .select()
        .single()

      if (payoutError || !created) {
        console.error('Payout method insert error:', payoutError)
        return { error: 'Could not save your payout method.' }
      }
      payoutMethodId     = created.id
      disbursementMethod = created.method_type
    } else {
      const { data: existing } = await supabase
        .from('borrower_payout_methods')
        .select('id, method_type')
        .eq('id', payoutSelection)
        .single()

      if (!existing) return { error: 'Selected payout method not found.' }
      payoutMethodId     = existing.id
      disbursementMethod = existing.method_type
    }
  }

  // ── Compute amortization & due date ───────────────────────────────────────
  const monthly_amortization = calcAmortization(amount, RATE_DECIMAL, term)
  const dueDate              = new Date()
  dueDate.setMonth(dueDate.getMonth() + 1)

  // ── Atomic disbursement via RPC ───────────────────────────────────────────
  // disburse_loan() inserts the loan and credits the wallet in one transaction.
  // If either step fails, both roll back — no more orphaned loan rows or
  // missing wallet credits.
  const { error: rpcError } = await supabase.rpc('disburse_loan', {
    p_borrower_id:         borrower.id,
    p_principal:           amount,
    p_interest_rate:       INTEREST_RATE,
    p_term_months:         term,
    p_monthly_amort:       Number(monthly_amortization.toFixed(2)),
    p_due_date:            dueDate.toISOString().split('T')[0],
    p_disbursement_method: disbursementMethod,
    p_payout_method_id:    payoutMethodId,
  })

  if (rpcError) {
    console.error('disburse_loan RPC error:', rpcError)
    return { error: 'Failed to process your loan. Please try again.' }
  }

  revalidatePath('/loans')
  revalidatePath('/home')
  return { success: true, amount, disbursementMethod }
}


// ─── 2. External Payment ──────────────────────────────────────────────────────
// Handles both single-loan payments (PayLoanModal) and bundled statements.
export type PayLoanState = { error?: string; success?: boolean }

export async function recordExternalPayment(
  prevState: PayLoanState | null,
  formData: FormData
): Promise<PayLoanState> {
  const { supabase, user, borrower } = await getAuthContext()
  if (!user)     return { error: 'Session expired. Please log in again.' }
  if (!borrower) return { error: 'Borrower profile not found.' }

  const method          = formData.get('method') as string
  const referenceNumber = (formData.get('reference_number') as string | null) || null
  const VALID_METHODS   = ['gcash', 'maya', 'bank_transfer', 'cash', 'check', 'card']

  if (!VALID_METHODS.includes(method))
    return { error: 'Select a valid payment method.' }
  if (!referenceNumber?.trim() && ['gcash', 'maya', 'bank_transfer'].includes(method))
    return { error: 'Reference number is required for bank/e-wallet payments.' }

  // ── Resolve allocations (bundle path or single-loan path) ─────────────────
  const loansJson    = (formData.get('loans_json') || formData.get('allocations')) as string | null
  const singleLoanId = formData.get('loan_id') as string | null
  const singleAmount = formData.get('amount') ? Number(formData.get('amount')) : null

  let rawAllocations: { loan_id: string; amount: number }[]

  if (loansJson) {
    try {
      const parsed: { loan_id?: string; id?: string; amount: number }[] = JSON.parse(loansJson)
      if (parsed.length === 0) return { error: 'No active loans in this statement.' }
      rawAllocations = parsed.map(l => ({ loan_id: l.loan_id ?? l.id!, amount: l.amount }))
    } catch (err) {
      console.error('Error parsing payment JSON:', err)
      return { error: 'Something went wrong processing your payment.' }
    }
  } else if (singleLoanId && singleAmount) {
    rawAllocations = [{ loan_id: singleLoanId, amount: singleAmount }]
  } else {
    return { error: 'No payment details found.' }
  }

  for (const a of rawAllocations) {
    if (!a.loan_id || !a.amount || isNaN(a.amount) || a.amount <= 0)
      return { error: 'Invalid payment amount.' }
  }

  // ── Verify every loan belongs to this borrower ────────────────────────────
  const { data: loans } = await supabase
    .from('loans')
    .select('id, status')
    .eq('borrower_id', borrower.id)
    .in('id', rawAllocations.map(a => a.loan_id))

  if (!loans || loans.length !== rawAllocations.length)
    return { error: 'One or more loans could not be found.' }
  if (loans.some(l => !['active', 'overdue'].includes(l.status)))
    return { error: 'One or more loans cannot accept payments.' }

  // ── Insert payment rows ───────────────────────────────────────────────────
  const { error: insertError } = await supabase.from('loan_payments').insert(
    rawAllocations.map(a => ({
      loan_id:          a.loan_id,
      amount:           a.amount,
      method,
      reference_number: referenceNumber?.trim() || null,
      paid_at:          new Date().toISOString(),
    }))
  )

  if (insertError) {
    console.error('External payment insert error:', insertError)
    return { error: 'Could not record payment. Please try again.' }
  }

  // ── Reconcile statuses after payment ─────────────────────────────────────
  // Moves loans to 'paid' if now fully settled, or updates overdue state.
  await supabase.rpc('sync_loan_statuses', { p_borrower_id: borrower.id })

  revalidatePath('/loans')
  revalidatePath('/home')
  return { success: true }
}


// ─── 3. Bundled Wallet Payment ────────────────────────────────────────────────
// Pays all allocations from the borrower's wallet in one atomic DB transaction.
// If any loan fails (wrong borrower, wrong status, insufficient balance),
// the entire bundle rolls back — no partial payment states.
export type PayBundleState = { error?: string; success?: boolean }

export async function payMonthlyBundle(
  prevState: PayBundleState | null,
  formData: FormData
): Promise<PayBundleState> {
  const { supabase, user, borrower } = await getAuthContext()
  if (!user)     return { error: 'Session expired. Please log in again.' }
  if (!borrower) return { error: 'Borrower profile not found.' }

  const allocationsRaw = (formData.get('allocations') || formData.get('loans_json')) as string | null
  if (!allocationsRaw) return { error: 'Nothing to pay.' }

  let parsedData: { loan_id?: string; id?: string; amount: number }[]
  try {
    parsedData = JSON.parse(allocationsRaw)
  } catch {
    return { error: 'Invalid payment data.' }
  }

  if (!Array.isArray(parsedData) || parsedData.length === 0)
    return { error: 'Nothing to pay.' }

  // Normalise — accept both { loan_id } and { id } from the frontend
  const allocations = parsedData.map(a => ({
    loan_id: a.loan_id ?? a.id!,
    amount:  a.amount,
  }))

  for (const a of allocations) {
    if (!a.loan_id || !a.amount || a.amount <= 0)
      return { error: 'Invalid payment allocation.' }
  }

  // ── Delegate entirely to the atomic RPC ──────────────────────────────────
  // pay_bundle_from_wallet():
  //   1. Locks wallet row
  //   2. Validates total against balance
  //   3. Locks each loan row
  //   4. Inserts payment records
  //   5. Flips fully-settled loans to 'paid'
  //   6. Debits wallet and writes wallet_transaction
  //   All in one transaction — atomically.
  const { error: rpcError } = await supabase.rpc('pay_bundle_from_wallet', {
    p_borrower_id: borrower.id,
    p_allocations: JSON.stringify(allocations),
  })

  if (rpcError) {
    console.error('pay_bundle_from_wallet RPC error:', rpcError)

    if (rpcError.message.includes('Insufficient wallet balance'))
      return { error: 'Insufficient wallet balance for this payment.' }
    if (rpcError.message.includes('cannot accept payments'))
      return { error: 'One of these loans can no longer accept payments.' }
    if (rpcError.message.includes('not found'))
      return { error: 'One or more loans could not be found.' }

    return { error: 'Payment failed. Please try again.' }
  }

  revalidatePath('/wallet')
  revalidatePath('/home')
  revalidatePath('/loans')
  return { success: true }
}


// ─── 4. Status Sync ───────────────────────────────────────────────────────────
// Lightweight call-site utility used by page.tsx before rendering.
// Keeps the DB as source of truth instead of relying on client-side inference.
export async function syncLoanStatuses(): Promise<void> {
  const { supabase, borrower } = await getAuthContext()
  if (!borrower) return

  const { error } = await supabase.rpc('sync_loan_statuses', {
    p_borrower_id: borrower.id,
  })

  if (error) console.error('[syncLoanStatuses]', error.message)
}