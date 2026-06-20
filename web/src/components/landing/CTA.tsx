import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'

export function CTA() {
  const navigate = useNavigate()

  return (
    <section className="border-t border-[var(--color-border-subtle)] bg-[var(--color-bg-secondary)] py-[var(--space-16)]">
      <div className="mx-auto max-w-2xl px-4 text-center">
        <h2 className="mb-4 text-2xl font-semibold md:text-3xl">准备好开始了吗？</h2>
        <p className="mb-8 text-[var(--color-text-secondary)]">
          立即体验 ChatGPT，让 AI 成为你的得力助手
        </p>
        <Button size="lg" onClick={() => navigate('/chat')}>
          立即开始
        </Button>
      </div>
    </section>
  )
}
