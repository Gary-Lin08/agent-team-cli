interface EmptyStateProps {
  userName?: string
  suggestions?: string[]
  onSuggestionClick: (text: string) => void
}

const DEFAULT_SUGGESTIONS = [
  '写一封邮件',
  '解释量子计算',
  '帮我写一段 React 代码',
  '总结一篇文章',
]

export function EmptyState({
  userName = 'Kai',
  suggestions = DEFAULT_SUGGESTIONS,
  onSuggestionClick,
}: EmptyStateProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 py-12">
      <div className="mb-8 flex h-16 w-16 items-center justify-center rounded-[var(--radius-full)] bg-[var(--color-brand)] text-2xl font-semibold text-white">
        AI
      </div>
      <h2 className="mb-2 text-2xl font-semibold">你好，{userName}</h2>
      <p className="mb-8 text-[var(--color-text-secondary)]">今天有什么可以帮到你？</p>
      <div className="grid w-full max-w-lg grid-cols-2 gap-3">
        {suggestions.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => onSuggestionClick(s)}
            className="rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-bg-primary)] px-4 py-3 text-left text-sm transition-colors hover:bg-[var(--color-bg-tertiary)]"
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  )
}
