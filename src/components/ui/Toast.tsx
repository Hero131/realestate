import { useEffect } from 'react'

export type ToastVariant = 'success' | 'error' | 'info'

export type ToastProps = {
  message: string
  variant?: ToastVariant
  onClose: () => void
  durationMs?: number
}

const variantStyles: Record<ToastVariant, string> = {
  success: 'border-[#B7DFCA] bg-[var(--published-bg)] text-[var(--published-ink)]',
  error: 'border-[#F5C2C0] bg-[var(--danger-bg)] text-[var(--danger)]',
  info: 'border-[#C7D3E3] bg-[#EFF4FA] text-[var(--primary)]',
}

function ToastIcon({ variant }: { variant: ToastVariant }) {
  if (variant === 'success') {
    return (
      <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" className="h-6 w-6 shrink-0">
        <path
          fillRule="evenodd"
          d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z"
          clipRule="evenodd"
        />
      </svg>
    )
  }

  if (variant === 'error') {
    return (
      <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" className="h-6 w-6 shrink-0">
        <path
          fillRule="evenodd"
          d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm0-11a1 1 0 0 1 1 1v3a1 1 0 1 1-2 0V8a1 1 0 0 1 1-1Zm0 7a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z"
          clipRule="evenodd"
        />
      </svg>
    )
  }

  return (
    <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" className="h-6 w-6 shrink-0">
      <path
        fillRule="evenodd"
        d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-7-4a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM9 9a.75.75 0 0 0 0 1.5h.253a.25.25 0 0 1 .244.304l-.459 2.066A1.75 1.75 0 0 0 10.747 15H11a.75.75 0 0 0 0-1.5h-.253a.25.25 0 0 1-.244-.304l.459-2.066A1.75 1.75 0 0 0 9.253 9H9Z"
        clipRule="evenodd"
      />
    </svg>
  )
}

export function Toast({
  message,
  variant = 'info',
  onClose,
  durationMs = 3500,
}: ToastProps) {
  useEffect(() => {
    if (!durationMs) return
    const timer = window.setTimeout(onClose, durationMs)
    return () => window.clearTimeout(timer)
  }, [durationMs, onClose])

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-4 bottom-24 z-50 mx-auto max-w-md md:bottom-6"
    >
      <div
        className={`flex items-center justify-between gap-3 rounded-[14px] border px-4 py-3 shadow-[var(--shadow-soft)] ${variantStyles[variant]}`}
      >
        <div className="flex items-center gap-2.5 text-[16px] font-semibold leading-snug">
          <ToastIcon variant={variant} />
          <span>{message}</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss notification"
          className="pressable inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-[10px] hover:bg-black/5"
        >
          <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" className="h-5 w-5">
            <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
          </svg>
        </button>
      </div>
    </div>
  )
}
