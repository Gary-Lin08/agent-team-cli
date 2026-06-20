import { cn } from '@/lib/cn'

interface LogoProps {
  className?: string
  showText?: boolean
}

export function Logo({ className, showText = true }: LogoProps) {
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        className="h-6 w-6 shrink-0"
        aria-hidden="true"
      >
        <path d="M22.28 9.82a5.94 5.94 0 0 0-.52-4.91 6.1 6.1 0 0 0-6.57-2.92A5.94 5.94 0 0 0 12.06 0h-.12a5.94 5.94 0 0 0-5.13 2.99 6.1 6.1 0 0 0-6.57 2.92 5.94 5.94 0 0 0-.74 3.04 5.94 5.94 0 0 0 2.08 4.48 5.94 5.94 0 0 0-.52 4.91 6.1 6.1 0 0 0 6.57 2.92 5.94 5.94 0 0 0 5.13-2.99 6.1 6.1 0 0 0 6.57-2.92 5.94 5.94 0 0 0 .74-3.04 5.94 5.94 0 0 0-2.08-4.48zM12.06 18.1a6.1 6.1 0 0 1-5.82-4.22 5.94 5.94 0 0 1 2.08-6.48 6.1 6.1 0 0 1 6.48 0 5.94 5.94 0 0 1 2.08 6.48 6.1 6.1 0 0 1-5.82 4.22z" />
      </svg>
      {showText && (
        <span className="text-base font-semibold tracking-tight">ChatGPT</span>
      )}
    </div>
  )
}
