import { useEffect, useRef } from 'react'
import { MessageBubble } from './MessageBubble'
import type { Message } from '@/types/chat'

interface MessageListProps {
  messages: Message[]
  isStreaming?: boolean
  onCopy?: (messageId: string) => void
}

export function MessageList({ messages, isStreaming, onCopy }: MessageListProps) {
  const bottomRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const shouldAutoScroll = useRef(true)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const handleScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = container
      shouldAutoScroll.current = scrollHeight - scrollTop - clientHeight < 100
    }

    container.addEventListener('scroll', handleScroll)
    return () => container.removeEventListener('scroll', handleScroll)
  }, [])

  useEffect(() => {
    if (shouldAutoScroll.current) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, isStreaming])

  return (
    <div ref={containerRef} className="flex-1 overflow-y-auto" aria-live="polite">
      {messages.map((msg) => (
        <MessageBubble
          key={msg.id}
          message={msg}
          onCopy={onCopy ? () => onCopy(msg.id) : undefined}
        />
      ))}
      <div ref={bottomRef} />
    </div>
  )
}
