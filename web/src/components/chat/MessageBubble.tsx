import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Copy, RotateCcw } from 'lucide-react'
import { cn } from '@/lib/cn'
import { IconButton } from '@/components/ui/IconButton'
import type { Message } from '@/types/chat'

interface MessageBubbleProps {
  message: Message
  onCopy?: () => void
  onRegenerate?: () => void
}

export function MessageBubble({ message, onCopy, onRegenerate }: MessageBubbleProps) {
  const isUser = message.role === 'user'
  const isStreaming = message.status === 'streaming'

  return (
    <div
      className={cn(
        'group flex w-full gap-4 px-4 py-6',
        isUser ? 'justify-end' : 'justify-start',
      )}
    >
      {!isUser && (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-full)] bg-[var(--color-brand)] text-sm font-medium text-white">
          AI
        </div>
      )}

      <div
        className={cn(
          'relative max-w-[85%] md:max-w-[var(--chat-content-max-width)]',
          isUser && 'flex flex-col items-end',
        )}
      >
        <div
          className={cn(
            'rounded-[var(--radius-lg)] px-4 py-3',
            isUser
              ? 'bg-[var(--color-bg-tertiary)] text-[var(--color-text-primary)]'
              : 'bg-transparent text-[var(--color-text-primary)]',
          )}
        >
          {isUser ? (
            <p className="whitespace-pre-wrap text-base leading-relaxed">{message.content}</p>
          ) : (
            <div className="message-content">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown>
              {isStreaming && <span className="streaming-cursor">▍</span>}
            </div>
          )}
        </div>

        {!isUser && message.status === 'done' && (
          <div className="mt-1 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
            {onCopy && (
              <IconButton icon={<Copy size={14} />} label="复制" size="sm" onClick={onCopy} />
            )}
            {onRegenerate && (
              <IconButton
                icon={<RotateCcw size={14} />}
                label="重新生成"
                size="sm"
                onClick={onRegenerate}
              />
            )}
          </div>
        )}
      </div>
    </div>
  )
}
