import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { ModelOption } from '@/types/chat'

interface ModelSelectorProps {
  models: ModelOption[]
  value: string
  onChange: (modelId: string) => void
  compact?: boolean
  disabled?: boolean
}

export function ModelSelector({
  models,
  value,
  onChange,
  compact = false,
  disabled = false,
}: ModelSelectorProps) {
  const selected = models.find((m) => m.id === value) ?? models[0]

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild disabled={disabled}>
        <button
          type="button"
          className={cn(
            'inline-flex items-center gap-1 rounded-[var(--radius-md)] px-2 py-1 text-sm font-medium text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--state-hover-overlay)] hover:text-[var(--color-text-primary)] disabled:opacity-40',
            compact && 'text-xs',
          )}
        >
          {selected?.label}
          <ChevronDown size={compact ? 14 : 16} />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className="z-50 min-w-[200px] rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-bg-elevated)] p-1 shadow-[var(--shadow-lg)]"
          sideOffset={4}
        >
          {models.map((model) => (
            <DropdownMenu.Item
              key={model.id}
              disabled={model.disabled}
              className={cn(
                'cursor-pointer rounded-[var(--radius-sm)] px-3 py-2 text-sm outline-none data-[highlighted]:bg-[var(--color-bg-tertiary)]',
                model.id === value && 'font-medium text-[var(--color-brand)]',
              )}
              onSelect={() => onChange(model.id)}
            >
              <div>{model.label}</div>
              {model.description && (
                <div className="text-xs text-[var(--color-text-tertiary)]">{model.description}</div>
              )}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
