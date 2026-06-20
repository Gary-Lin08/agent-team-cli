import { cn } from '@/lib/cn'

type AvatarSize = 'xs' | 'sm' | 'md' | 'lg'

interface AvatarProps {
  src?: string
  alt: string
  fallback?: string
  size?: AvatarSize
}

const sizeStyles: Record<AvatarSize, string> = {
  xs: 'h-6 w-6 text-xs',
  sm: 'h-8 w-8 text-sm',
  md: 'h-10 w-10 text-base',
  lg: 'h-12 w-12 text-lg',
}

export function Avatar({ src, alt, fallback, size = 'md' }: AvatarProps) {
  const initials = fallback ?? alt.slice(0, 1).toUpperCase()

  if (src) {
    return (
      <img
        src={src}
        alt={alt}
        className={cn('rounded-[var(--radius-full)] object-cover', sizeStyles[size])}
      />
    )
  }

  return (
    <div
      className={cn(
        'flex items-center justify-center rounded-[var(--radius-full)] bg-[var(--color-brand)] font-medium text-white',
        sizeStyles[size],
      )}
      aria-hidden="true"
    >
      {initials}
    </div>
  )
}
