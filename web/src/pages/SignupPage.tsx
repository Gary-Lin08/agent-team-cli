import { AuthLayout } from '@/components/auth/AuthLayout'
import { SignupForm } from '@/components/auth/SignupForm'

export function SignupPage() {
  return (
    <AuthLayout title="创建账号" subtitle="免费开始使用 ChatGPT">
      <SignupForm />
    </AuthLayout>
  )
}
