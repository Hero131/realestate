import type { ButtonHTMLAttributes } from 'react'

export type ButtonVariant = 'primary' | 'whatsapp' | 'outline' | 'danger'
export type ButtonSize = 'lg' | 'xl'

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  size?: ButtonSize
  fullWidth?: boolean
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)]',
  whatsapp: 'bg-[var(--whatsapp)] text-white hover:bg-[var(--whatsapp-hover)]',
  outline:
    'border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[#F3EFE8]',
  danger: 'bg-[var(--danger)] text-white hover:bg-[#912018]',
}

const sizeClasses: Record<ButtonSize, string> = {
  lg: 'min-h-[52px] px-5 py-3 text-[18px]',
  xl: 'min-h-[56px] px-6 py-3.5 text-[18px]',
}

export function buttonClasses({
  variant = 'primary',
  size = 'lg',
  fullWidth = false,
  className = '',
}: {
  variant?: ButtonVariant
  size?: ButtonSize
  fullWidth?: boolean
  className?: string
}): string {
  return [
    'pressable inline-flex items-center justify-center gap-2 rounded-[14px] font-semibold leading-tight disabled:cursor-not-allowed disabled:opacity-60',
    variantClasses[variant],
    sizeClasses[size],
    fullWidth ? 'w-full' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')
}

export function Button({
  variant = 'primary',
  size = 'lg',
  fullWidth = false,
  type = 'button',
  className = '',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClasses({ variant, size, fullWidth, className })}
      {...props}
    >
      {children}
    </button>
  )
}
