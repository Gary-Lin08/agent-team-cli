import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'

export function SignupForm() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim() || password.length < 6) return
    setLoading(true)
    setTimeout(() => {
      navigate('/chat')
    }, 500)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Input
        label="邮箱"
        type="email"
        placeholder="name@example.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
      />
      <Input
        label="密码"
        type="password"
        placeholder="至少 6 位"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        minLength={6}
        required
      />
      <Button type="submit" fullWidth loading={loading}>
        创建账号
      </Button>

      <div className="relative my-6">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-[var(--color-border-default)]" />
        </div>
        <div className="relative flex justify-center text-sm">
          <span className="bg-[var(--color-bg-primary)] px-2 text-[var(--color-text-secondary)]">
            或
          </span>
        </div>
      </div>

      <Button type="button" variant="secondary" fullWidth>
        使用 Google 注册
      </Button>

      <p className="text-center text-sm text-[var(--color-text-secondary)]">
        已有账号？{' '}
        <Link to="/login" className="text-[var(--color-text-link)] no-underline hover:underline">
          登录
        </Link>
      </p>
    </form>
  )
}
