import { cn } from '@/lib/cn'

type IconButtonSize = 'sm' | 'md' | 'lg'
type IconButtonVariant = 'default' | 'ghost' | 'filled'

interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon: React.ReactNode
  label: string
  size?: IconButtonSize
  variant?: IconButtonVariant
  active?: boolean
}

const sizeStyles: Record<IconButtonSize, string> = {
  sm: 'h-8 w-8',
  md: 'h-9 w-9',
  lg: 'h-11 w-11',
}

const variantStyles: Record<IconButtonVariant, string> = {
  default: 'hover:bg-[var(--state-hover-overlay)]',
  ghost: 'hover:bg-[var(--state-hover-overlay)]',
  filled: 'bg-[var(--color-bg-tertiary)] hover:bg-[var(--color-bg-elevated)]',
}

export function IconButton({
  icon,
  label,
  size = 'md',
  variant = 'ghost',
  active = false,
  className,
  ...props
}: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      className={cn(
        'inline-flex items-center justify-center rounded-[var(--radius-full)] transition-all duration-[var(--duration-fast)] active:scale-95',
        sizeStyles[size],
        variantStyles[variant],
        active && 'bg-[var(--color-bg-tertiary)]',
        className,
      )}
      {...props}
    >
      {icon}
    </button>
  )
}
