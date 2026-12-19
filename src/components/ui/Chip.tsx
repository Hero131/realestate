import type { ButtonHTMLAttributes, ReactNode } from 'react'

type ChipBaseProps = {
  children: ReactNode
  active?: boolean
  className?: string
}

export type ChipButtonProps = ChipBaseProps &
  ButtonHTMLAttributes<HTMLButtonElement>

export function Chip({
  children,
  active = false,
  className = '',
  type = 'button',
  onClick,
  ...props
}: ChipButtonProps) {
  const shared = [
    'inline-flex items-center gap-1.5 rounded-[14px] border text-[16px] font-medium leading-tight',
    active
      ? 'border-[var(--primary)] bg-[var(--primary)] text-white'
      : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink)]',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  if (onClick) {
    return (
      <button
        type={type}
        onClick={onClick}
        aria-pressed={active}
        className={`pressable min-h-[52px] px-4 py-2.5 ${active ? '' : 'hover:bg-[#F3EFE8]'} ${shared}`}
        {...props}
      >
        {children}
      </button>
    )
  }

  return (
    <span className={`px-3 py-1.5 bg-[#F5F2EC] ${shared}`}>
      {children}
    </span>
  )
}
