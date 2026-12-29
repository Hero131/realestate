import { useState } from 'react'
import { Chip } from '@/components/ui'
import { formatPrice } from '@/lib/format'
import {
  calcEmi,
  DEFAULT_DOWN_PAYMENT_PCT,
  DEFAULT_RATE,
  DEFAULT_YEARS,
  DOWN_PAYMENT_OPTIONS,
  formatEmiAmount,
  INTEREST_RATE_STEP,
  MAX_INTEREST_RATE,
  MIN_INTEREST_RATE,
  TENURE_OPTIONS,
} from '@/lib/emi'

type EmiCalculatorProps = {
  propertyPrice: number
}

export function EmiCalculator({ propertyPrice }: EmiCalculatorProps) {
  const [downPaymentPct, setDownPaymentPct] = useState<number>(
    DEFAULT_DOWN_PAYMENT_PCT,
  )
  const [ratePct, setRatePct] = useState<number>(DEFAULT_RATE)
  const [years, setYears] = useState<number>(DEFAULT_YEARS)

  const loanAmount = Math.round(propertyPrice * (1 - downPaymentPct / 100))
  const monthlyEmi = calcEmi(loanAmount, ratePct, years)
  const totalPayable = Math.round(monthlyEmi * years * 12)
  const totalInterest = Math.max(0, totalPayable - loanAmount)

  function adjustRate(delta: number) {
    setRatePct((current) => {
      const next = Math.round((current + delta) * 100) / 100
      return Math.min(MAX_INTEREST_RATE, Math.max(MIN_INTEREST_RATE, next))
    })
  }

  return (
    <section id="emi" className="scroll-mt-6 space-y-5 border-t border-[var(--border)] pt-6">
      <div>
        <h2 className="text-[20px] font-bold text-[var(--ink)]">
          EMI calculator
        </h2>
        <p className="mt-1 text-[16px] text-[var(--muted)]">
          Based on {formatPrice(propertyPrice, null)}
        </p>
      </div>

      {/* Down payment */}
      <div className="space-y-2">
        <p className="text-[16px] font-semibold text-[var(--ink)]">
          Down payment
        </p>
        <div className="flex flex-wrap gap-2">
          {DOWN_PAYMENT_OPTIONS.map((pct) => (
            <Chip
              key={pct}
              active={downPaymentPct === pct}
              onClick={() => setDownPaymentPct(pct)}
            >
              {pct}%
            </Chip>
          ))}
        </div>
      </div>

      {/* Interest rate stepper */}
      <div className="space-y-2">
        <p className="text-[16px] font-semibold text-[var(--ink)]">
          Interest rate
        </p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Decrease interest rate"
            disabled={ratePct <= MIN_INTEREST_RATE}
            onClick={() => adjustRate(-INTEREST_RATE_STEP)}
            className="pressable inline-flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[14px] border border-[var(--border)] bg-[var(--surface)] text-[24px] font-bold text-[var(--primary)] hover:bg-[#F3EFE8] disabled:opacity-40"
          >
            −
          </button>

          <div className="flex min-h-[52px] flex-1 items-center justify-center rounded-[14px] border border-[var(--border)] bg-[#FAF8F5] px-4 text-[20px] font-extrabold text-[var(--ink)]">
            {ratePct.toFixed(ratePct % 1 === 0 ? 1 : 2).replace(/0$/, '')}%
          </div>

          <button
            type="button"
            aria-label="Increase interest rate"
            disabled={ratePct >= MAX_INTEREST_RATE}
            onClick={() => adjustRate(INTEREST_RATE_STEP)}
            className="pressable inline-flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[14px] border border-[var(--border)] bg-[var(--surface)] text-[24px] font-bold text-[var(--primary)] hover:bg-[#F3EFE8] disabled:opacity-40"
          >
            +
          </button>
        </div>
      </div>

      {/* Tenure */}
      <div className="space-y-2">
        <p className="text-[16px] font-semibold text-[var(--ink)]">
          Tenure (years)
        </p>
        <div className="flex flex-wrap gap-2">
          {TENURE_OPTIONS.map((yr) => (
            <Chip
              key={yr}
              active={years === yr}
              onClick={() => setYears(yr)}
            >
              {yr} yr
            </Chip>
          ))}
        </div>
      </div>

      {/* Result card */}
      <div className="rounded-[16px] border border-[var(--primary)]/20 bg-[#EFF4FA] p-4 sm:p-5">
        <p className="text-[16px] font-semibold text-[var(--muted)]">
          Monthly EMI
        </p>
        <p className="text-price-lg mt-1 text-[var(--primary)]">
          {formatEmiAmount(monthlyEmi)}
          <span className="text-[18px] font-semibold text-[var(--muted)]">
            /month
          </span>
        </p>

        <dl className="mt-4 space-y-2 border-t border-[var(--primary)]/15 pt-4 text-[16px]">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-[var(--muted)]">Loan amount</dt>
            <dd className="font-bold text-[var(--ink)]">
              {formatPrice(loanAmount, null)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-[var(--muted)]">Total interest</dt>
            <dd className="font-bold text-[var(--ink)]">
              {formatPrice(totalInterest, null)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-[var(--muted)]">Total payable</dt>
            <dd className="font-bold text-[var(--primary)]">
              {formatPrice(totalPayable, null)}
            </dd>
          </div>
        </dl>
      </div>

      <p className="text-[16px] text-[var(--muted)]">
        Approximate. Your bank&apos;s rate and charges may differ.
      </p>
    </section>
  )
}
