import { describe, it, expect, beforeEach, vi } from 'vitest'
import { useChatStore } from '@/stores/chatStore'

vi.mock('@/services/mockChatEngine', () => ({
  streamMockResponse: vi.fn(async (_text: string, onChunk: (c: string) => void) => {
    const full = '模拟 AI 回复内容'
    for (const char of full) {
      onChunk(char)
    }
    return full
  }),
}))

describe('chatStore', () => {
  beforeEach(() => {
    localStorage.clear()
    useChatStore.setState({
      conversations: [],
      messages: {},
      activeConversationId: null,
      isStreaming: false,
      selectedModel: 'gpt-4o',
    })
  })

  it('createConversation 创建新会话并设为 active', () => {
    const id = useChatStore.getState().createConversation()
    const state = useChatStore.getState()
    expect(state.activeConversationId).toBe(id)
    expect(state.conversations).toHaveLength(1)
    expect(state.conversations[0].title).toBe('新对话')
    expect(state.messages[id]).toEqual([])
  })

  it('sendMessage 添加用户与助手消息并完成流式', async () => {
    const id = useChatStore.getState().createConversation()
    await useChatStore.getState().sendMessage('你好世界')

    const state = useChatStore.getState()
    expect(state.isStreaming).toBe(false)
    const msgs = state.messages[id]!
    expect(msgs).toHaveLength(2)
    expect(msgs[0].role).toBe('user')
    expect(msgs[0].content).toBe('你好世界')
    expect(msgs[1].role).toBe('assistant')
    expect(msgs[1].content).toBe('模拟 AI 回复内容')
    expect(msgs[1].status).toBe('done')
    expect(state.conversations[0].title).toBe('你好世界')
  })

  it('sendMessage 忽略空白输入', async () => {
    await useChatStore.getState().sendMessage('   ')
    expect(useChatStore.getState().conversations).toHaveLength(0)
  })

  it('sendMessage 流式期间拒绝重复发送', async () => {
    useChatStore.setState({ isStreaming: true })
    await useChatStore.getState().sendMessage('test')
    expect(useChatStore.getState().conversations).toHaveLength(0)
  })

  it('deleteConversation 删除会话及消息', () => {
    const id = useChatStore.getState().createConversation()
    useChatStore.getState().deleteConversation(id)
    const state = useChatStore.getState()
    expect(state.conversations).toHaveLength(0)
    expect(state.messages[id]).toBeUndefined()
    expect(state.activeConversationId).toBeNull()
  })

  it('hydrate 从 localStorage 恢复数据', () => {
    const conv = { id: 'abc', title: '历史', updatedAt: new Date().toISOString() }
    localStorage.setItem('chatgpt-clone-conversations', JSON.stringify([conv]))
    localStorage.setItem('chatgpt-clone-messages', JSON.stringify({ abc: [] }))

    useChatStore.getState().hydrate()
    expect(useChatStore.getState().conversations).toHaveLength(1)
    expect(useChatStore.getState().messages.abc).toEqual([])
  })

  it('clearAll 清空所有数据', () => {
    useChatStore.getState().createConversation()
    useChatStore.getState().clearAll()
    expect(useChatStore.getState().conversations).toHaveLength(0)
    expect(localStorage.getItem('chatgpt-clone-conversations')).toBe('[]')
  })
})
