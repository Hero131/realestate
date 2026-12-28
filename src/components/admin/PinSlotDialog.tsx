import { useState } from 'react'
import { Button, ConfirmDialog } from '@/components/ui'
import { StarIcon } from '@/components/admin/AdminIcons'
import { CloseIcon } from '@/components/customer/PropertyIcons'

export type PinOccupant = {
  id: string
  code: string | null
  title: string
  featured_rank: number | null
}

type PinSlotDialogProps = {
  open: boolean
  target: PinOccupant | null
  pinnedProperties: PinOccupant[]
  loading?: boolean
  onSelect: (rank: number | null, conflictPropertyId: string | null) => void
  onCancel: () => void
}

export function PinSlotDialog({
  open,
  target,
  pinnedProperties,
  loading = false,
  onSelect,
  onCancel,
}: PinSlotDialogProps) {
  const [pendingSwap, setPendingSwap] = useState<{
    rank: number
    occupant: PinOccupant
  } | null>(null)

  if (!open || !target) return null

  function handleSlotClick(rank: number | null) {
    if (!target) return
    if (rank === null) {
      onSelect(null, null)
      return
    }
    const occupant = pinnedProperties.find(
      (item) => item.featured_rank === rank && item.id !== target.id,
    )
    if (occupant) {
      setPendingSwap({ rank, occupant })
      return
    }
    onSelect(rank, null)
  }

  return (
    <>
      {!pendingSwap && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pin-slot-title"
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
              <div>
                <h2
                  id="pin-slot-title"
                  className="text-[20px] font-bold text-[var(--ink)]"
                >
                  Pin to top
                </h2>
                <p className="mt-1 text-[16px] text-[var(--muted)]">
                  {target.code} · {target.title}
                </p>
              </div>
              <button
                type="button"
                onClick={onCancel}
                aria-label="Close"
                className="pressable inline-flex h-[48px] w-[48px] items-center justify-center rounded-[12px] text-[var(--muted)] hover:bg-[#F3EFE8]"
              >
                <CloseIcon className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 grid gap-3">
              {([1, 2, 3] as const).map((rank) => {
                const occupant = pinnedProperties.find(
                  (item) => item.featured_rank === rank,
                )
                const isCurrent = target.featured_rank === rank

                return (
                  <button
                    key={rank}
                    type="button"
                    disabled={loading}
                    onClick={() => handleSlotClick(rank)}
                    className={`pressable flex min-h-[56px] w-full items-center justify-between gap-3 rounded-[14px] border px-4 py-3 text-left ${
                      isCurrent
                        ? 'border-[var(--primary)] bg-[#EFF4FA]'
                        : 'border-[var(--border)] bg-[var(--surface)] hover:bg-[#F6F3EE]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-[18px] font-bold text-[var(--ink)]">
                        <StarIcon className="h-4 w-4 text-[var(--primary)]" />
                        <span>Position {rank}</span>
                      </p>
                      <p className="truncate text-[16px] text-[var(--muted)]">
                        {isCurrent
                          ? 'Currently pinned here'
                          : occupant
                            ? `${occupant.code} · ${occupant.title}`
                            : 'Empty slot'}
                      </p>
                    </div>
                  </button>
                )
              })}

              <Button
                variant="outline"
                fullWidth
                disabled={loading || target.featured_rank == null}
                onClick={() => handleSlotClick(null)}
              >
                None (unpin)
              </Button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingSwap)}
        title={`Replace ${pendingSwap?.occupant.title ?? ''} at position ${pendingSwap?.rank ?? ''}?`}
        message={`${target.title} will take position ${pendingSwap?.rank ?? ''}, and ${pendingSwap?.occupant.title ?? ''} will be unpinned.`}
        confirmLabel="Replace"
        variant="primary"
        loading={loading}
        onCancel={() => setPendingSwap(null)}
        onConfirm={() => {
          if (!pendingSwap) return
          const swap = pendingSwap
          setPendingSwap(null)
          onSelect(swap.rank, swap.occupant.id)
        }}
      />
    </>
  )
}
