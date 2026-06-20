import { cn } from '@/lib/cn'

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
}

export function Input({ label, error, className, id, ...props }: InputProps) {
  const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-')

  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={inputId} className="text-sm font-medium text-[var(--color-text-secondary)]">
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={cn(
          'h-11 w-full rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-bg-input)] px-3 text-base text-[var(--color-text-primary)] placeholder:text-[var(--color-text-secondary)] transition-shadow focus:border-[var(--color-brand)] focus:shadow-[0_0_0_2px_var(--color-focus-ring)] focus:outline-none',
          error && 'border-[var(--color-danger)]',
          className,
        )}
        {...props}
      />
      {error && <p className="text-sm text-[var(--color-danger)]">{error}</p>}
    </div>
  )
}
