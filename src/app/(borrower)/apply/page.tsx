// src/app/(borrower)/apply/page.tsx
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import ApplyClient from './ApplyClient'

export default async function ApplyPage() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: borrower } = await supabase
    .from('borrowers')
    .select('id, first_name, credit_limit')
    .eq('profile_id', user.id)
    .single()

  if (!borrower) redirect('/register')

  // ── Sync statuses before computing available credit ───────────────────────
  // Without this, a loan the borrower just finished paying off may still be
  // marked 'active' in the DB, so its full principal_amount would still count
  // against `outstanding` — showing them less available credit than they have.
  // sync_loan_statuses only issues UPDATEs for loans whose status actually
  // changed, so the overhead is negligible when nothing needs to move.
  const { error: syncError } = await supabase.rpc('sync_loan_statuses', {
    p_borrower_id: borrower.id,
  })
  if (syncError) console.error('[ApplyPage] sync_loan_statuses failed:', syncError.message)

  const [{ data: openLoans }, { data: payoutMethods }] = await Promise.all([
    supabase
      .from('loans')
      .select('principal_amount')
      .eq('borrower_id', borrower.id)
      .in('status', ['active', 'overdue']),
    supabase
      .from('borrower_payout_methods')
      .select('id, method_type, label, bank_name, account_name, account_number')
      .eq('borrower_id', borrower.id),
  ])

  // `outstanding` is the sum of committed principal on all open loans.
  // This is intentionally the reserved amount (not remaining balance) because
  // that's the same metric submitLoan uses for the credit-limit guard — keeping
  // the page and the server action in sync.
  const outstanding = openLoans?.reduce((sum, loan) => sum + Number(loan.principal_amount), 0) ?? 0
  const available   = Math.max(0, (borrower.credit_limit ?? 0) - outstanding)

  return (
    <ApplyClient
      firstName={borrower.first_name}
      creditLimit={borrower.credit_limit ?? 0}
      available={available}
      outstanding={outstanding}
      payoutMethods={payoutMethods ?? []}
    />
  )
}