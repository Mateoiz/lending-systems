// src/app/actions/loans.ts
'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

const INTEREST_RATE = 3        // stored as 3 (%) in the DB
const RATE_DECIMAL = 0.03      // used for math
const MIN_AMOUNT = 500         // ₱500 minimum draw
const VALID_TERMS = [3, 6, 12]

function calcAmortization(principal: number, rate: number, n: number) {
  // Diminishing balance formula
  return (principal * rate * Math.pow(1 + rate, n)) / (Math.pow(1 + rate, n) - 1)
}

// ── 1. Loan Application Action ──
export async function submitLoan(
  prevState: { error?: string; success?: boolean; amount?: number; disbursementMethod?: string } | null,
  formData: FormData
) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return { error: 'Your session has expired. Please log in again.' }
  }

  const { data: borrower } = await supabase
    .from('borrowers')
    .select('id, credit_limit')
    .eq('profile_id', user.id)
    .single()

  if (!borrower) {
    return { error: 'Borrower profile not found.' }
  }

  const { data: activeLoans } = await supabase
    .from('loans')
    .select('principal_amount')
    .eq('borrower_id', borrower.id)
    .in('status', ['active', 'overdue'])

  const usedCredit = activeLoans?.reduce((sum, l) => sum + Number(l.principal_amount), 0) ?? 0
  const availableCredit = Math.max(0, (borrower.credit_limit ?? 10000) - usedCredit)

  const amount = Number(formData.get('amount'))
  const term = Number(formData.get('term'))
  const purpose = (formData.get('purpose') as string | null) ?? ''
  const payoutSelection = (formData.get('payoutMethodId') as string | null) ?? 'wallet'
  const newPayoutRaw = formData.get('newPayout') as string | null

  // Validation
  if (!amount || isNaN(amount) || amount < MIN_AMOUNT) {
    return { error: `Minimum draw amount is ₱${MIN_AMOUNT.toLocaleString('en-PH')}.` }
  }
  if (amount > availableCredit) {
    return { error: `Amount exceeds your available credit of ₱${availableCredit.toLocaleString('en-PH')}.` }
  }
  if (!VALID_TERMS.includes(term)) {
    return { error: 'Invalid loan term selected.' }
  }

  // Resolve payout method
  let payoutMethodId: string | null = null
  let disbursementMethod = 'lend_it_be_wallet'

  if (payoutSelection !== 'wallet') {
    if (payoutSelection === 'new' && newPayoutRaw) {
      const newPayout = JSON.parse(newPayoutRaw)
      if (!newPayout.account_name || !newPayout.account_number) {
        return { error: 'Please complete the new payout method details.' }
      }
      const { data: created, error: payoutError } = await supabase
        .from('borrower_payout_methods')
        .insert({ borrower_id: borrower.id, ...newPayout })
        .select()
        .single()
      if (payoutError || !created) {
        console.error('Payout method insert error:', payoutError)
        return { error: 'Could not save your payout method.' }
      }
      payoutMethodId = created.id
      disbursementMethod = created.method_type
    } else {
      const { data: existing } = await supabase
        .from('borrower_payout_methods')
        .select('id, method_type')
        .eq('id', payoutSelection)
        .single()
      if (!existing) {
        return { error: 'Selected payout method not found.' }
      }
      payoutMethodId = existing.id
      disbursementMethod = existing.method_type
    }
  }

  const monthly_amortization = calcAmortization(amount, RATE_DECIMAL, term)

  const dueDate = new Date()
  dueDate.setMonth(dueDate.getMonth() + 1)

  const { error } = await supabase
    .from('loans')
    .insert({
      borrower_id: borrower.id,
      principal_amount: amount,
      interest_rate: INTEREST_RATE,
      term_months: term,
      monthly_amortization: Number(monthly_amortization.toFixed(2)),
      status: 'active',
      due_date: dueDate.toISOString().split('T')[0],
      disbursed_at: new Date().toISOString(),
      disbursement_method: disbursementMethod,
      payout_method_id: payoutMethodId,
      ...(purpose ? { purpose } : {}),
    })

  if (error) {
    console.error('Loan insert error:', error)
    return { error: 'Failed to process your loan. Please try again.' }
  }

  // Wallet disbursement
  if (disbursementMethod === 'lend_it_be_wallet') {
    await supabase.rpc('increment_wallet_balance', {
      p_borrower_id: borrower.id,
      p_amount: amount,
    })
  }

  revalidatePath('/loans')
  revalidatePath('/home')

  return { success: true, amount, disbursementMethod }
}

// ── 2. External Payment Action (handles both single-loan and bundled payments) ──
export type PayLoanState = { error?: string; success?: boolean }

export async function recordExternalPayment(
  prevState: PayLoanState | null,
  formData: FormData
): Promise<PayLoanState> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Session expired. Please log in again.' }

  const { data: borrower } = await supabase
    .from('borrowers')
    .select('id')
    .eq('profile_id', user.id)
    .single()
  if (!borrower) return { error: 'Borrower profile not found.' }

  const method = formData.get('method') as string
  const referenceNumber = (formData.get('reference_number') as string | null) || null

if (!['gcash', 'maya', 'bank_transfer', 'cash', 'check', 'card'].includes(method)) {
      return { error: 'Select a valid payment method.' }
  }
  if (!referenceNumber?.trim() && ['gcash', 'maya', 'bank_transfer'].includes(method)) {
    return { error: 'Reference number is required for bank/e-wallet payments.' }
  }

  // Bundle path: loans_json / allocations present (multiple loans, one receipt)
  const loansJson = (formData.get('loans_json') || formData.get('allocations')) as string | null

  // Single-loan path: PayLoanModal sends loan_id + amount directly
  const singleLoanId = formData.get('loan_id') as string | null
  const singleAmount = formData.get('amount') ? Number(formData.get('amount')) : null

  let rawAllocations: { loan_id: string; amount: number }[]

  if (loansJson) {
    try {
      const parsed: any[] = JSON.parse(loansJson)
      if (parsed.length === 0) return { error: 'No active loans in this statement.' }
      rawAllocations = parsed.map(loan => ({
        loan_id: loan.loan_id || loan.id,
        amount: loan.amount,
      }))
    } catch (err) {
      console.error('Error processing bill JSON:', err)
      return { error: 'Something went wrong processing your bill.' }
    }
  } else if (singleLoanId && singleAmount) {
    rawAllocations = [{ loan_id: singleLoanId, amount: singleAmount }]
  } else {
    return { error: 'No bill details found.' }
  }

  for (const a of rawAllocations) {
    if (!a.loan_id || !a.amount || isNaN(a.amount) || a.amount <= 0) {
      return { error: 'Invalid payment amount.' }
    }
  }

  // Verify every loan belongs to this borrower and can accept payments
  const { data: loans } = await supabase
    .from('loans')
    .select('id, status')
    .eq('borrower_id', borrower.id)
    .in('id', rawAllocations.map(a => a.loan_id))

  if (!loans || loans.length !== rawAllocations.length) {
    return { error: 'One or more loans could not be found.' }
  }
  if (loans.some(l => !['active', 'overdue'].includes(l.status))) {
    return { error: 'One or more loans cannot accept payments.' }
  }

  const paymentsToInsert = rawAllocations.map(a => ({
    loan_id: a.loan_id,
    amount: a.amount,
    method,
    reference_number: referenceNumber?.trim() || null,
    paid_at: new Date().toISOString(),
  }))

  const { error } = await supabase.from('loan_payments').insert(paymentsToInsert)
  if (error) {
    console.error('External payment insert error:', error)
    return { error: 'Could not record payment. Please try again.' }
  }

  revalidatePath('/loans')
  revalidatePath('/home')
  return { success: true }
}

// ── 3. Bundled Monthly Payment Action (from wallet) ──
export type PayBundleState = { error?: string; success?: boolean }

export async function payMonthlyBundle(
  prevState: PayBundleState | null,
  formData: FormData
): Promise<PayBundleState> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Session expired. Please log in again.' }

  const { data: borrower } = await supabase
    .from('borrowers')
    .select('id')
    .eq('profile_id', user.id)
    .single()
  if (!borrower) return { error: 'Borrower profile not found.' }

  // Gracefully accept either key from the frontend
  const allocationsRaw = (formData.get('allocations') || formData.get('loans_json')) as string | null
  if (!allocationsRaw) return { error: 'Nothing to pay.' }

  let parsedData: any[]
  try {
    parsedData = JSON.parse(allocationsRaw)
  } catch {
    return { error: 'Invalid payment data.' }
  }

  if (!Array.isArray(parsedData) || parsedData.length === 0) {
    return { error: 'Nothing to pay.' }
  }

  // Normalize so it handles `{ id, amount }` OR `{ loan_id, amount }` seamlessly
  const allocations: { loan_id: string; amount: number }[] = parsedData.map(a => ({
    loan_id: a.loan_id || a.id,
    amount: a.amount
  }))

  for (const a of allocations) {
    if (!a.loan_id || !a.amount || a.amount <= 0) {
      return { error: 'Invalid payment allocation.' }
    }
  }

  // Pre-check total against wallet balance so we fail fast with a clear
  // message instead of partially paying some loans and stopping mid-bundle.
  const totalAmount = allocations.reduce((s, a) => s + a.amount, 0)
  const { data: wallet } = await supabase
    .from('borrower_wallets')
    .select('balance')
    .eq('borrower_id', borrower.id)
    .single()

  if (!wallet || wallet.balance < totalAmount) {
    return { error: 'Insufficient wallet balance for this payment.' }
  }

  // Pay each loan sequentially using the existing atomic per-loan RPC.
  // Sequential (not Promise.all) so balance checks inside the RPC stay
  // consistent as each payment lands.
  for (const a of allocations) {
    const { error: rpcError } = await supabase.rpc('pay_loan_from_wallet', {
      p_borrower_id: borrower.id,
      p_loan_id: a.loan_id,
      p_amount: a.amount,
    })

    if (rpcError) {
      console.error('Bundled payment RPC error:', rpcError, 'loan:', a.loan_id)
      return {
        error: rpcError.message.includes('Insufficient')
          ? 'Insufficient wallet balance partway through payment. Some loans may be unpaid — check your loan history.'
          : rpcError.message.includes('cannot accept payments')
          ? 'One of these loans can no longer accept payments. Some loans may be unpaid — check your loan history.'
          : 'Payment failed partway through. Some loans may be unpaid — check your loan history.',
      }
    }
  }

  revalidatePath('/wallet')
  revalidatePath('/home')
  revalidatePath('/loans')
  return { success: true }
}