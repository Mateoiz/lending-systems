// src/lib/loan-math.ts

export interface AmortizationScheduleRow {
  month: number
  date: Date
  payment: number
  principalPaid: number
  interestPaid: number
  remainingBalance: number
}

/**
 * Calculates the exact monthly amortization payment.
 */
export function calculateMonthlyPayment(principal: number, annualRate: number, months: number): number {
  if (annualRate === 0) return principal / months
  
  const monthlyRate = annualRate / 100 / 12
  const factor = Math.pow(1 + monthlyRate, months)
  const payment = principal * ((monthlyRate * factor) / (factor - 1))
  
  return Number(payment.toFixed(2))
}

/**
 * Generates a full month-by-month payment schedule.
 */
export function generateSchedule(
  principal: number, 
  annualRate: number, 
  months: number, 
  startDate: Date = new Date()
): AmortizationScheduleRow[] {
  const monthlyPayment = calculateMonthlyPayment(principal, annualRate, months)
  const monthlyRate = annualRate / 100 / 12
  
  let balance = principal
  const schedule: AmortizationScheduleRow[] = []

  for (let i = 1; i <= months; i++) {
    const interest = Number((balance * monthlyRate).toFixed(2))
    let principalPaid = Number((monthlyPayment - interest).toFixed(2))
    
    // Adjust final payment to account for rounding errors
    if (i === months) {
      principalPaid = balance
    }
    
    balance = Number((balance - principalPaid).toFixed(2))
    if (balance < 0) balance = 0

    const paymentDate = new Date(startDate)
    paymentDate.setMonth(paymentDate.getMonth() + i)

    schedule.push({
      month: i,
      date: paymentDate,
      payment: principalPaid + interest,
      principalPaid,
      interestPaid: interest,
      remainingBalance: balance
    })
  }

  return schedule
}