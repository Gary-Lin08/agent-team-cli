import { AuthLayout } from '@/components/auth/AuthLayout'
import { LoginForm } from '@/components/auth/LoginForm'

export function LoginPage() {
  return (
    <AuthLayout title="欢迎回来" subtitle="登录你的 ChatGPT 账号">
      <LoginForm />
    </AuthLayout>
  )
}
