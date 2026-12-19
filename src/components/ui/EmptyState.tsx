import type { ReactNode } from 'react'
import { Card } from '@/components/ui/Card'

export type EmptyStateProps = {
  title: string
  message?: string
  icon?: ReactNode
  action?: ReactNode
  className?: string
}

export function EmptyState({
  title,
  message,
  icon,
  action,
  className = '',
}: EmptyStateProps) {
  return (
    <Card padding="lg" className={`text-center ${className}`.trim()}>
      {icon && (
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#F3EFE8] text-[var(--primary)]">
          {icon}
        </div>
      )}
      <h3 className="text-[20px] font-bold leading-snug text-[var(--ink)]">{title}</h3>
      {message && (
        <p className="mx-auto mt-2 max-w-sm text-[18px] leading-relaxed text-[var(--muted)]">
          {message}
        </p>
      )}
      {action && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          {action}
        </div>
      )}
    </Card>
  )
}
