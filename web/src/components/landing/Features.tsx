import { MessageSquare, Paperclip, Zap } from 'lucide-react'

const FEATURES = [
  {
    id: 'chat',
    icon: <MessageSquare className="h-6 w-6 text-[var(--color-brand)]" />,
    title: '自然对话',
    description: '像与人交谈一样自然流畅，理解上下文，给出精准回答。',
  },
  {
    id: 'multimodal',
    icon: <Paperclip className="h-6 w-6 text-[var(--color-brand)]" />,
    title: '多模态支持',
    description: '支持图片、文件等多种输入方式，拓展 AI 应用场景。',
  },
  {
    id: 'fast',
    icon: <Zap className="h-6 w-6 text-[var(--color-brand)]" />,
    title: '快速响应',
    description: '毫秒级响应速度，流式输出让对话更加连贯自然。',
  },
]

export function Features() {
  return (
    <section id="features" className="border-t border-[var(--color-border-subtle)] bg-[var(--color-bg-secondary)] py-[var(--space-16)]">
      <div className="mx-auto max-w-[var(--page-max-width)] px-4 md:px-6">
        <h2 className="mb-12 text-center text-2xl font-semibold md:text-3xl">强大功能</h2>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => (
            <div
              key={feature.id}
              className="rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-bg-primary)] p-6 transition-shadow hover:shadow-[var(--shadow-md)]"
            >
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-bg-tertiary)]">
                {feature.icon}
              </div>
              <h3 className="mb-2 text-lg font-medium">{feature.title}</h3>
              <p className="text-sm leading-relaxed text-[var(--color-text-secondary)]">
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
