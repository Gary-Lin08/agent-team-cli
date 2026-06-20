import { useEffect } from 'react'
import { Menu } from 'lucide-react'
import { Sidebar } from '@/components/layout/Sidebar'
import { MobileDrawer } from '@/components/layout/MobileDrawer'
import { IconButton } from '@/components/ui/IconButton'
import { ModelSelector } from '@/components/chat/ModelSelector'
import { useUIStore } from '@/stores/uiStore'
import { useIsDesktop } from '@/hooks/useMediaQuery'
import { DEFAULT_MODELS } from '@/types/chat'
import { cn } from '@/lib/cn'
import type { Conversation } from '@/types/chat'

interface AppShellProps {
  conversations: Conversation[]
  activeConversationId: string | null
  selectedModel: string
  onNewChat: () => void
  onSelectConversation: (id: string) => void
  onDeleteConversation: (id: string) => void
  onModelChange: (modelId: string) => void
  children: React.ReactNode
}

export function AppShell({
  conversations,
  activeConversationId,
  selectedModel,
  onNewChat,
  onSelectConversation,
  onDeleteConversation,
  onModelChange,
  children,
}: AppShellProps) {
  const isDesktop = useIsDesktop()
  const sidebarOpen = useUIStore((s) => s.sidebarOpen)
  const sidebarCollapsed = useUIStore((s) => s.sidebarCollapsed)
  const setSidebarOpen = useUIStore((s) => s.setSidebarOpen)
  const setSidebarCollapsed = useUIStore((s) => s.setSidebarCollapsed)

  useEffect(() => {
    if (sidebarOpen && !isDesktop) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [sidebarOpen, isDesktop])

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && sidebarOpen) setSidebarOpen(false)
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [sidebarOpen, setSidebarOpen])

  const sidebarProps = {
    open: sidebarOpen,
    onOpenChange: setSidebarOpen,
    collapsed: sidebarCollapsed,
    onCollapsedChange: setSidebarCollapsed,
    conversations,
    activeConversationId,
    onNewChat,
    onSelectConversation,
    onDeleteConversation,
    isDesktop,
  }

  return (
    <div className="flex h-screen overflow-hidden bg-[var(--color-bg-primary)]">
      {isDesktop ? (
        <Sidebar {...sidebarProps} />
      ) : (
        <MobileDrawer open={sidebarOpen} onClose={() => setSidebarOpen(false)}>
          <Sidebar {...sidebarProps} />
        </MobileDrawer>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {!isDesktop && (
          <header className="flex h-[52px] shrink-0 items-center justify-between border-b border-[var(--color-border-subtle)] px-4">
            <IconButton
              icon={<Menu size={20} />}
              label="打开侧边栏"
              onClick={() => setSidebarOpen(true)}
            />
            <ModelSelector
              models={DEFAULT_MODELS}
              value={selectedModel}
              onChange={onModelChange}
              compact
            />
            <div className="w-9" />
          </header>
        )}

        <main className={cn('flex min-h-0 flex-1 flex-col')}>{children}</main>
      </div>
    </div>
  )
}
