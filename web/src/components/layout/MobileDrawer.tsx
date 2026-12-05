import { cn } from '@/lib/cn'

interface MobileDrawerProps {
  open: boolean
  onClose: () => void
  children: React.ReactNode
}

export function MobileDrawer({ open, onClose, children }: MobileDrawerProps) {
  if (!open) return null

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-[var(--color-bg-primary)]/50 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="侧边栏"
        className={cn('fixed inset-y-0 left-0 z-50 w-[var(--sidebar-width)]')}
      >
        {children}
      </div>
    </>
  )
}
