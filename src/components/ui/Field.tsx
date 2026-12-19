import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react'

export const inputBaseClasses =
  'min-h-[52px] w-full rounded-[14px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-[18px] text-[var(--ink)] placeholder:text-[#6B7280] focus:border-[var(--primary)]'

export const inputErrorClasses =
  'border-[var(--danger)] focus:border-[var(--danger)]'

export type FieldProps = {
  label: string
  htmlFor?: string
  helperText?: string
  error?: string | null
  className?: string
  children: ReactNode
}

export function Field({
  label,
  htmlFor,
  helperText,
  error,
  className = '',
  children,
}: FieldProps) {
  return (
    <div className={`block space-y-2 ${className}`.trim()}>
      <label
        htmlFor={htmlFor}
        className="block text-[18px] font-semibold leading-snug text-[var(--ink)]"
      >
        {label}
      </label>

      {children}

      {helperText && !error && (
        <p className="text-[16px] leading-snug text-[var(--muted)]">{helperText}</p>
      )}

      {error && (
        <p
          role="alert"
          className="flex items-start gap-2 text-[16px] font-medium leading-snug text-[var(--danger)]"
        >
          <svg
            viewBox="0 0 20 20"
            fill="currentColor"
            aria-hidden="true"
            className="mt-0.5 h-5 w-5 shrink-0"
          >
            <path
              fillRule="evenodd"
              d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm0-11a1 1 0 0 1 1 1v3a1 1 0 1 1-2 0V8a1 1 0 0 1 1-1Zm0 7a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z"
              clipRule="evenodd"
            />
          </svg>
          <span>{error}</span>
        </p>
      )}
    </div>
  )
}

export type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  hasError?: boolean
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { hasError = false, className = '', ...props },
  ref,
) {
  return (
    <input
      ref={ref}
      aria-invalid={hasError || undefined}
      className={[
        inputBaseClasses,
        hasError ? inputErrorClasses : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    />
  )
})
