import { formatPrice } from '@/lib/format'

export const DEFAULT_DOWN_PAYMENT_PCT = 20
export const DEFAULT_RATE = 8.5
export const DEFAULT_YEARS = 20

export const DOWN_PAYMENT_OPTIONS = [10, 20, 30, 40, 50] as const
export const TENURE_OPTIONS = [5, 10, 15, 20, 25, 30] as const
export const MIN_INTEREST_RATE = 6
export const MAX_INTEREST_RATE = 15
export const INTEREST_RATE_STEP = 0.25

/**
 * Calculates monthly EMI using the standard reducing-balance formula.
 * Handles ratePct === 0 cleanly.
 */
export function calcEmi(
  principal: number,
  ratePct: number,
  years: number,
): number {
  if (principal <= 0 || years <= 0 || Number.isNaN(principal) || Number.isNaN(years)) {
    return 0
  }

  const months = years * 12
  if (ratePct <= 0 || Number.isNaN(ratePct)) {
    return principal / months
  }

  const monthlyRate = ratePct / 12 / 100
  const factor = Math.pow(1 + monthlyRate, months)
  return (principal * monthlyRate * factor) / (factor - 1)
}

export function roundToNearest100(value: number): number {
  return Math.round(value / 100) * 100
}

export function calcDefaultMonthlyEmi(propertyPrice: number): number {
  const loanPrincipal = propertyPrice * (1 - DEFAULT_DOWN_PAYMENT_PCT / 100)
  return roundToNearest100(
    calcEmi(loanPrincipal, DEFAULT_RATE, DEFAULT_YEARS),
  )
}

export function formatEmiAmount(amount: number): string {
  return formatPrice(roundToNearest100(amount), null)
}
