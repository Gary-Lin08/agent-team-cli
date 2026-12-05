import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { ChatPage } from '@/pages/ChatPage'
import { useChatStore } from '@/stores/chatStore'

vi.mock('@/services/mockChatEngine', () => ({
  streamMockResponse: vi.fn(async (_text: string, onChunk: (c: string) => void) => {
    const full = '这是 AI 模拟回复'
    for (const char of full) onChunk(char)
    return full
  }),
}))

function renderChat(initialPath = '/chat') {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route path="/chat" element={<ChatPage />} />
        <Route path="/chat/:conversationId" element={<ChatPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('ChatPage 集成', () => {
  beforeEach(() => {
    useChatStore.getState().clearAll()
  })

  it('渲染侧边栏、空状态与输入框', () => {
    renderChat()
    expect(screen.getByRole('button', { name: '新对话' })).toBeInTheDocument()
    expect(screen.getByText('今天有什么可以帮到你？')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('询问任何问题')).toBeInTheDocument()
    expect(screen.getByText('ChatGPT 可能会犯错。请核查重要信息。')).toBeInTheDocument()
  })

  it('发送消息后显示用户与 AI 回复', async () => {
    const user = userEvent.setup()
    renderChat()

    const textarea = screen.getByPlaceholderText('询问任何问题')
    await user.type(textarea, '你好')
    await user.click(screen.getByLabelText('发送消息'))

    expect(within(screen.getByRole('main')).getByText('你好', { exact: true })).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.getByText('这是 AI 模拟回复')).toBeInTheDocument()
    })
  })

  it('新对话按钮创建空白会话', async () => {
    const user = userEvent.setup()
    renderChat()

    await user.type(screen.getByPlaceholderText('询问任何问题'), '第一条消息')
    await user.click(screen.getByLabelText('发送消息'))
    await waitFor(() => expect(within(screen.getByRole('main')).getByText('第一条消息')).toBeInTheDocument())

    await user.click(screen.getByRole('button', { name: '新对话' }))
    expect(screen.getByText('今天有什么可以帮到你？')).toBeInTheDocument()
  })

  it('点击建议卡片发送消息', async () => {
    const user = userEvent.setup()
    renderChat()
    await user.click(screen.getByRole('button', { name: '写一封邮件' }))
    await waitFor(() => {
      expect(within(screen.getByRole('main')).getByText('写一封邮件')).toBeInTheDocument()
    })
  })
})
