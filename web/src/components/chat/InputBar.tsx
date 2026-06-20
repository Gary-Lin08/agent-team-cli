import { useRef, useEffect, useCallback } from 'react'
import { Paperclip, ArrowUp, Loader2 } from 'lucide-react'
import { cn } from '@/lib/cn'
import { IconButton } from '@/components/ui/IconButton'
import { ModelSelector } from './ModelSelector'
import type { ModelOption } from '@/types/chat'

interface InputBarProps {
  value: string
  onChange: (value: string) => void
  onSend: () => void
  placeholder?: string
  disabled?: boolean
  loading?: boolean
  maxRows?: number
  minRows?: number
  models?: ModelOption[]
  selectedModel?: string
  onModelChange?: (modelId: string) => void
  showModelSelector?: boolean
}

export function InputBar({
  value,
  onChange,
  onSend,
  placeholder = '询问任何问题',
  disabled = false,
  loading = false,
  maxRows = 8,
  minRows = 1,
  models = [],
  selectedModel = '',
  onModelChange,
  showModelSelector = true,
}: InputBarProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const adjustHeight = useCallback(() => {
    const ta = textareaRef.current
    if (!ta) return
    ta.style.height = 'auto'
    const lineHeight = 24
    const maxHeight = lineHeight * maxRows
    ta.style.height = `${Math.min(ta.scrollHeight, maxHeight)}px`
  }, [maxRows])

  useEffect(() => {
    adjustHeight()
  }, [value, adjustHeight])

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      if (value.trim() && !disabled && !loading) {
        onSend()
      }
    }
  }

  const canSend = value.trim().length > 0 && !disabled && !loading

  return (
    <div className="sticky bottom-0 bg-[var(--color-bg-primary)] px-4 pb-4 pt-2">
      <div className="mx-auto max-w-[var(--input-bar-max-width)]">
        <div
          className={cn(
            'flex items-end gap-2 rounded-[var(--radius-xl)] border border-[var(--color-border-default)] bg-[var(--color-bg-input)] p-2 shadow-[var(--shadow-input)] transition-shadow focus-within:shadow-[var(--shadow-input-focus)]',
          )}
        >
          <IconButton
            icon={<Paperclip size={18} />}
            label="添加附件"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled}
          />
          <input ref={fileInputRef} type="file" className="hidden" accept="image/*,.pdf" />

          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            disabled={disabled || loading}
            rows={minRows}
            className="max-h-[192px] min-h-[24px] flex-1 resize-none bg-transparent py-2 text-base leading-6 text-[var(--color-text-primary)] placeholder:text-[var(--color-text-secondary)] focus:outline-none disabled:opacity-50 md:text-base"
            style={{ fontSize: '16px' }}
          />

          {showModelSelector && models.length > 0 && onModelChange && (
            <ModelSelector
              models={models}
              value={selectedModel}
              onChange={onModelChange}
            />
          )}

          <IconButton
            icon={
              loading ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                <ArrowUp size={18} />
              )
            }
            label="发送消息"
            size="sm"
            variant="filled"
            disabled={!canSend}
            className={cn(
              canSend
                ? 'bg-[var(--color-brand)] text-white hover:bg-[var(--color-brand-hover)]'
                : 'opacity-40',
            )}
            onClick={onSend}
          />
        </div>
        <p className="mt-2 text-center text-xs text-[var(--color-text-tertiary)]">
          ChatGPT 可能会犯错。请核查重要信息。
        </p>
      </div>
    </div>
  )
}
