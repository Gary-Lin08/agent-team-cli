import { MessageSquare, Trash2 } from 'lucide-react'
import { cn } from '@/lib/cn'
import { IconButton } from '@/components/ui/IconButton'
import type { Conversation } from '@/types/chat'

interface ConversationItemProps {
  conversation: Conversation
  active?: boolean
  onSelect: () => void
  onDelete?: () => void
}

export function ConversationItem({
  conversation,
  active = false,
  onSelect,
  onDelete,
}: ConversationItemProps) {
  return (
    <div
      className={cn(
        'group relative flex items-center rounded-[var(--radius-md)] transition-colors',
        active && 'bg-[var(--color-bg-tertiary)]',
        !active && 'hover:bg-[var(--color-bg-tertiary)]',
      )}
    >
      {active && (
        <div className="absolute left-0 h-6 w-[3px] rounded-r bg-[var(--color-brand)]" />
      )}
      <button
        type="button"
        onClick={onSelect}
        className="flex flex-1 items-center gap-2 truncate px-3 py-2.5 text-left text-sm text-[var(--color-text-primary)]"
      >
        <MessageSquare size={16} className="shrink-0 text-[var(--color-text-secondary)]" />
        <span className="truncate">{conversation.title}</span>
      </button>
      {onDelete && (
        <IconButton
          icon={<Trash2 size={14} />}
          label="删除对话"
          size="sm"
          className="mr-1 opacity-0 transition-opacity group-hover:opacity-100"
          onClick={(e) => {
            e.stopPropagation()
            onDelete()
          }}
        />
      )}
    </div>
  )
}
