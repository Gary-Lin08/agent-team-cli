import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { InputBar } from '@/components/chat/InputBar'

const defaultProps = {
  value: '',
  onChange: vi.fn(),
  onSend: vi.fn(),
  models: [],
  selectedModel: 'gpt-4o',
}

describe('InputBar', () => {
  it('渲染输入框和发送按钮', () => {
    render(<InputBar {...defaultProps} />)
    expect(screen.getByPlaceholderText('询问任何问题')).toBeInTheDocument()
    expect(screen.getByLabelText('发送消息')).toBeInTheDocument()
  })

  it('Enter 发送消息', async () => {
    const onSend = vi.fn()
    render(<InputBar {...defaultProps} value="hello" onSend={onSend} />)
    const textarea = screen.getByPlaceholderText('询问任何问题')
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: false })
    expect(onSend).toHaveBeenCalledOnce()
  })

  it('Shift+Enter 不发送消息', () => {
    const onSend = vi.fn()
    render(<InputBar {...defaultProps} value="hello" onSend={onSend} />)
    const textarea = screen.getByPlaceholderText('询问任何问题')
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: true })
    expect(onSend).not.toHaveBeenCalled()
  })

  it('空白内容时 Enter 不发送', () => {
    const onSend = vi.fn()
    render(<InputBar {...defaultProps} value="   " onSend={onSend} />)
    const textarea = screen.getByPlaceholderText('询问任何问题')
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: false })
    expect(onSend).not.toHaveBeenCalled()
  })

  it('disabled/loading 时 Enter 不发送', () => {
    const onSend = vi.fn()
    render(<InputBar {...defaultProps} value="hello" onSend={onSend} disabled loading />)
    const textarea = screen.getByPlaceholderText('询问任何问题')
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: false })
    expect(onSend).not.toHaveBeenCalled()
  })

  it('点击发送按钮触发 onSend', async () => {
    const user = userEvent.setup()
    const onSend = vi.fn()
    render(<InputBar {...defaultProps} value="test" onSend={onSend} />)
    await user.click(screen.getByLabelText('发送消息'))
    expect(onSend).toHaveBeenCalledOnce()
  })

  it('空白时发送按钮 disabled', () => {
    render(<InputBar {...defaultProps} value="" />)
    expect(screen.getByLabelText('发送消息')).toBeDisabled()
  })
})
