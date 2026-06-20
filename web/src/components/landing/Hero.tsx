import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { ArrowRight } from 'lucide-react'

export function Hero() {
  const navigate = useNavigate()

  return (
    <section className="mx-auto flex max-w-[800px] flex-col items-center px-4 py-[var(--space-16)] text-center md:py-24">
      <h1 className="mb-4 text-[32px] font-semibold leading-tight tracking-tight md:text-[48px]">
        有什么可以帮忙的？
      </h1>
      <p className="mb-8 max-w-xl text-lg text-[var(--color-text-secondary)] md:text-xl">
        基于 GPT 的智能对话，助力你的每一天
      </p>
      <Button
        size="lg"
        rightIcon={<ArrowRight size={18} />}
        onClick={() => navigate('/chat')}
      >
        开始使用
      </Button>
    </section>
  )
}
