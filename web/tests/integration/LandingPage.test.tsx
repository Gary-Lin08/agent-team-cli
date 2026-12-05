import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LandingPage } from '@/pages/LandingPage'

function renderLanding() {
  return render(
    <MemoryRouter>
      <LandingPage />
    </MemoryRouter>,
  )
}

describe('LandingPage 集成', () => {
  it('渲染 Navbar 导航链接', () => {
    renderLanding()
    const nav = within(screen.getByRole('navigation'))
    expect(nav.getByRole('link', { name: /ChatGPT/i })).toBeInTheDocument()
    expect(nav.getByRole('link', { name: '功能' })).toBeInTheDocument()
    expect(nav.getByRole('link', { name: '定价' })).toBeInTheDocument()
    expect(nav.getByRole('button', { name: '登录' })).toBeInTheDocument()
    expect(nav.getByRole('button', { name: '免费试用' })).toBeInTheDocument()
  })

  it('渲染 Hero 区块', () => {
    renderLanding()
    expect(screen.getByRole('heading', { name: '有什么可以帮忙的？' })).toBeInTheDocument()
    expect(screen.getByText('基于 GPT 的智能对话，助力你的每一天')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '开始使用' })).toBeInTheDocument()
  })

  it('渲染 Features 区块', () => {
    renderLanding()
    expect(screen.getByRole('heading', { name: '强大功能' })).toBeInTheDocument()
    expect(screen.getByText('自然对话')).toBeInTheDocument()
    expect(screen.getByText('多模态支持')).toBeInTheDocument()
    expect(screen.getByText('快速响应')).toBeInTheDocument()
  })

  it('渲染 Footer 区块', () => {
    renderLanding()
    expect(screen.getByText('产品')).toBeInTheDocument()
    expect(screen.getByText('公司')).toBeInTheDocument()
    expect(screen.getByText('© 2026 OpenAI Clone Project. Demo only.')).toBeInTheDocument()
  })

  it('渲染 Pricing 与 CTA 区块', () => {
    renderLanding()
    expect(screen.getByRole('heading', { name: '选择适合你的方案' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '立即开始' })).toBeInTheDocument()
  })
})
