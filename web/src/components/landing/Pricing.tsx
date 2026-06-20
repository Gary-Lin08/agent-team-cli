import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/cn'

const PLANS = [
  {
    id: 'free',
    name: 'Free',
    price: '$0',
    period: '',
    description: '适合个人体验',
    features: ['基础对话', '标准响应速度', '有限使用量'],
    highlighted: false,
    ctaLabel: '注册',
  },
  {
    id: 'plus',
    name: 'Plus',
    price: '$20',
    period: '/month',
    description: '最受欢迎的选择',
    features: ['GPT-4o 访问', '更快响应', '优先访问新功能', 'DALL·E 图像生成'],
    highlighted: true,
    ctaLabel: '升级',
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    price: '联系销售',
    period: '',
    description: '适合团队与企业',
    features: ['无限使用', '专属支持', 'SSO 单点登录', '数据隐私保障'],
    highlighted: false,
    ctaLabel: '联系',
  },
]

export function Pricing() {
  const navigate = useNavigate()

  return (
    <section id="pricing" className="py-[var(--space-16)]">
      <div className="mx-auto max-w-[var(--page-max-width)] px-4 md:px-6">
        <h2 className="mb-12 text-center text-2xl font-semibold md:text-3xl">选择适合你的方案</h2>
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {PLANS.map((plan) => (
            <div
              key={plan.id}
              className={cn(
                'flex flex-col rounded-[var(--radius-lg)] border p-6 transition-shadow hover:shadow-[var(--shadow-md)]',
                plan.highlighted
                  ? 'border-[var(--color-brand)] bg-[var(--color-bg-secondary)] shadow-[var(--shadow-md)]'
                  : 'border-[var(--color-border-default)] bg-[var(--color-bg-primary)]',
              )}
            >
              <div className="mb-4">
                <h3 className="text-lg font-semibold">
                  {plan.highlighted && '★ '}
                  {plan.name}
                </h3>
                <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{plan.description}</p>
              </div>
              <div className="mb-6">
                <span className="text-3xl font-bold">{plan.price}</span>
                {plan.period && (
                  <span className="text-[var(--color-text-secondary)]">{plan.period}</span>
                )}
              </div>
              <ul className="mb-6 flex-1 space-y-2">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
                    <span className="text-[var(--color-brand)]">✓</span>
                    {f}
                  </li>
                ))}
              </ul>
              <Button
                variant={plan.highlighted ? 'primary' : 'secondary'}
                fullWidth
                onClick={() => navigate(plan.id === 'enterprise' ? '/' : '/signup')}
              >
                {plan.ctaLabel}
              </Button>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
