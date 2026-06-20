import { Logo } from '@/components/ui/Logo'
import { Button } from '@/components/ui/Button'
import { Avatar } from '@/components/ui/Avatar'
import { IconButton } from '@/components/ui/IconButton'
import { ConversationItem } from '@/components/chat/ConversationItem'
import { cn } from '@/lib/cn'
import type { Conversation } from '@/types/chat'
import { PanelLeftClose, PanelLeft, Plus, Settings, LogOut } from 'lucide-react'

interface SidebarProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  collapsed?: boolean
  onCollapsedChange?: (collapsed: boolean) => void
  conversations: Conversation[]
  activeConversationId?: string | null
  onNewChat: () => void
  onSelectConversation: (id: string) => void
  onDeleteConversation?: (id: string) => void
  isDesktop?: boolean
}

export function Sidebar({
  open,
  onOpenChange,
  collapsed = false,
  onCollapsedChange,
  conversations,
  activeConversationId,
  onNewChat,
  onSelectConversation,
  onDeleteConversation,
  isDesktop = true,
}: SidebarProps) {
  const handleNewChat = () => {
    onNewChat()
    if (!isDesktop) onOpenChange(false)
  }

  const handleSelect = (id: string) => {
    onSelectConversation(id)
    if (!isDesktop) onOpenChange(false)
  }

  return (
    <aside
      className={cn(
        'flex h-full flex-col bg-[var(--color-bg-secondary)] transition-[width,transform] duration-[var(--duration-normal)] ease-[var(--ease-in-out)]',
        isDesktop
          ? cn('shrink-0 border-r border-[var(--color-border-subtle)]', collapsed ? 'w-0 overflow-hidden' : 'w-[var(--sidebar-width)]')
          : cn(
              'fixed inset-y-0 left-0 z-50 w-[var(--sidebar-width)] shadow-[var(--shadow-lg)]',
              open ? 'translate-x-0' : '-translate-x-full',
            ),
      )}
      aria-hidden={isDesktop && collapsed}
    >
      <div className="flex items-center justify-between px-3 py-3">
        <Logo showText={!collapsed} />
        {isDesktop && onCollapsedChange && (
          <IconButton
            icon={collapsed ? <PanelLeft size={18} /> : <PanelLeftClose size={18} />}
            label={collapsed ? '展开侧边栏' : '收起侧边栏'}
            onClick={() => onCollapsedChange(!collapsed)}
          />
        )}
        {!isDesktop && (
          <IconButton
            icon={<PanelLeftClose size={18} />}
            label="关闭侧边栏"
            onClick={() => onOpenChange(false)}
          />
        )}
      </div>

      <div className="px-3 pb-2">
        <Button
          variant="secondary"
          fullWidth
          leftIcon={<Plus size={18} />}
          onClick={handleNewChat}
          className="justify-start"
        >
          新对话
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto px-2 py-2">
        {conversations.length === 0 ? (
          <p className="px-3 py-2 text-xs text-[var(--color-text-tertiary)]">暂无历史对话</p>
        ) : (
          conversations.map((conv) => (
            <ConversationItem
              key={conv.id}
              conversation={conv}
              active={conv.id === activeConversationId}
              onSelect={() => handleSelect(conv.id)}
              onDelete={onDeleteConversation ? () => onDeleteConversation(conv.id) : undefined}
            />
          ))
        )}
      </div>

      <div className="border-t border-[var(--color-border-subtle)] p-3">
        <div className="flex items-center gap-3 rounded-[var(--radius-md)] p-2 hover:bg-[var(--state-hover-overlay)]">
          <Avatar alt="用户" fallback="K" size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">Kai</p>
            <p className="truncate text-xs text-[var(--color-text-secondary)]">Free plan</p>
          </div>
          <IconButton icon={<Settings size={16} />} label="设置" size="sm" />
          <IconButton icon={<LogOut size={16} />} label="退出" size="sm" />
        </div>
      </div>
    </aside>
  )
}
