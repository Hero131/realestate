import type { SelectHTMLAttributes } from 'react'
import { inputBaseClasses, inputErrorClasses } from '@/components/ui/Field'

export type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  hasError?: boolean
}

export function Select({
  hasError = false,
  className = '',
  children,
  ...props
}: SelectProps) {
  return (
    <div className="relative w-full">
      <select
        aria-invalid={hasError || undefined}
        className={[
          inputBaseClasses,
          hasError ? inputErrorClasses : '',
          'appearance-none pr-11',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
        {...props}
      >
        {children}
      </select>
      <svg
        viewBox="0 0 20 20"
        fill="currentColor"
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-3.5 h-5 w-5 -translate-y-1/2 text-[var(--muted)]"
      >
        <path
          fillRule="evenodd"
          d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.168l3.71-3.938a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z"
          clipRule="evenodd"
        />
      </svg>
    </div>
  )
}
