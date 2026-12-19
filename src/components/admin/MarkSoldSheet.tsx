import { FormEvent, useEffect, useState } from 'react'
import { Button, Field, Input } from '@/components/ui'
import { formatPrice } from '@/lib/format'
import type { MarkSoldInput } from '@/lib/adminProperties'
import { CloseIcon } from '@/components/customer/PropertyIcons'

type MarkSoldSheetProps = {
  open: boolean
  code: string
  title: string
  defaultPrice?: number | null
  loading?: boolean
  onConfirm: (sale: MarkSoldInput) => void
  onCancel: () => void
}

function todayIsoDate(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function MarkSoldSheet({
  open,
  code,
  title,
  defaultPrice,
  loading = false,
  onConfirm,
  onCancel,
}: MarkSoldSheetProps) {
  const [soldPrice, setSoldPrice] = useState('')
  const [buyerName, setBuyerName] = useState('')
  const [soldOn, setSoldOn] = useState(todayIsoDate)

  useEffect(() => {
    if (!open) return
    setSoldPrice(defaultPrice != null ? String(defaultPrice) : '')
    setBuyerName('')
    setSoldOn(todayIsoDate())

    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape' && !loading) onCancel()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, defaultPrice, loading, onCancel])

  if (!open) return null

  const numericPrice = soldPrice.trim()
    ? Number.parseInt(soldPrice.replace(/\D/g, ''), 10)
    : null
  const validPrice = numericPrice != null && !Number.isNaN(numericPrice) ? numericPrice : null

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    onConfirm({
      sold_price: validPrice,
      buyer_name: buyerName.trim() || null,
      sold_on: soldOn.trim() || null,
    })
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="mark-sold-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget && !loading) onCancel()
      }}
    >
      <div
        className="w-full max-w-md rounded-t-[20px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-soft)] sm:rounded-[16px] sm:p-6"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 20px)' }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="mark-sold-title"
              className="text-[20px] font-bold leading-snug text-[var(--ink)]"
            >
              Mark {code} as sold
            </h2>
            <p className="mt-1 truncate text-[16px] text-[var(--muted)]">{title}</p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            aria-label="Close"
            className="pressable inline-flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-[12px] text-[var(--muted)] hover:bg-[#F3EFE8]"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        <form className="mt-5 space-y-4" onSubmit={handleSubmit}>
          <Field
            label="Sold price (₹)"
            htmlFor="sold-price"
            helperText={validPrice != null ? `= ${formatPrice(validPrice, null)}` : 'Optional'}
          >
            <Input
              id="sold-price"
              type="text"
              inputMode="numeric"
              value={soldPrice}
              onChange={(event) =>
                setSoldPrice(event.target.value.replace(/[^\d]/g, ''))
              }
              placeholder="e.g. 12500000"
            />
          </Field>

          <Field label="Buyer name" htmlFor="buyer-name" helperText="Optional">
            <Input
              id="buyer-name"
              type="text"
              value={buyerName}
              onChange={(event) => setBuyerName(event.target.value)}
            />
          </Field>

          <Field label="Sold date" htmlFor="sold-on">
            <Input
              id="sold-on"
              type="date"
              value={soldOn}
              onChange={(event) => setSoldOn(event.target.value)}
            />
          </Field>

          <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row">
            <Button
              variant="outline"
              size="lg"
              fullWidth
              disabled={loading}
              onClick={onCancel}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              disabled={loading}
            >
              {loading ? 'Saving…' : 'Confirm sold'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
