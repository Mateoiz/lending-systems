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

  const outstanding = openLoans?.reduce((sum, loan) => sum + Number(loan.principal_amount), 0) ?? 0
  const available = Math.max(0, (borrower.credit_limit ?? 0) - outstanding)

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