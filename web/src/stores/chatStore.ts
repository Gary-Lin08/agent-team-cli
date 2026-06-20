import { create } from 'zustand'
import type { Conversation, Message } from '@/types/chat'
import { getStorageItem, setStorageItem } from '@/lib/storage'
import { streamMockResponse } from '@/services/mockChatEngine'

const CONVERSATIONS_KEY = 'chatgpt-clone-conversations'
const MESSAGES_KEY = 'chatgpt-clone-messages'

function generateId(): string {
  return crypto.randomUUID()
}

function deriveTitle(text: string): string {
  const trimmed = text.trim().slice(0, 40)
  return trimmed.length < text.trim().length ? `${trimmed}…` : trimmed || '新对话'
}

interface ChatState {
  conversations: Conversation[]
  messages: Record<string, Message[]>
  activeConversationId: string | null
  isStreaming: boolean
  selectedModel: string
  hydrate: () => void
  createConversation: () => string
  selectConversation: (id: string) => void
  deleteConversation: (id: string) => void
  sendMessage: (text: string) => Promise<void>
  setSelectedModel: (modelId: string) => void
  clearAll: () => void
}

export const useChatStore = create<ChatState>((set, get) => ({
  conversations: [],
  messages: {},
  activeConversationId: null,
  isStreaming: false,
  selectedModel: 'gpt-4o',

  hydrate: () => {
    const conversations = getStorageItem<Conversation[]>(CONVERSATIONS_KEY, [])
    const messages = getStorageItem<Record<string, Message[]>>(MESSAGES_KEY, {})
    set({ conversations, messages })
  },

  createConversation: () => {
    const id = generateId()
    const conversation: Conversation = {
      id,
      title: '新对话',
      updatedAt: new Date().toISOString(),
    }
    set((s) => {
      const conversations = [conversation, ...s.conversations]
      setStorageItem(CONVERSATIONS_KEY, conversations)
      return { conversations, activeConversationId: id, messages: { ...s.messages, [id]: [] } }
    })
    return id
  },

  selectConversation: (id) => {
    set({ activeConversationId: id })
  },

  deleteConversation: (id) => {
    set((s) => {
      const conversations = s.conversations.filter((c) => c.id !== id)
      const messages = { ...s.messages }
      delete messages[id]
      setStorageItem(CONVERSATIONS_KEY, conversations)
      setStorageItem(MESSAGES_KEY, messages)
      const activeConversationId =
        s.activeConversationId === id ? (conversations[0]?.id ?? null) : s.activeConversationId
      return { conversations, messages, activeConversationId }
    })
  },

  sendMessage: async (text) => {
    const trimmed = text.trim()
    if (!trimmed || get().isStreaming) return

    let convId = get().activeConversationId
    if (!convId) {
      convId = get().createConversation()
    }

    const userMsg: Message = {
      id: generateId(),
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
      status: 'done',
    }

    const assistantId = generateId()
    const assistantMsg: Message = {
      id: assistantId,
      role: 'assistant',
      content: '',
      createdAt: new Date().toISOString(),
      status: 'streaming',
    }

    set((s) => {
      const existing = s.messages[convId!] ?? []
      const isFirst = existing.length === 0
      const conversations = s.conversations.map((c) =>
        c.id === convId
          ? {
              ...c,
              title: isFirst ? deriveTitle(trimmed) : c.title,
              updatedAt: new Date().toISOString(),
            }
          : c,
      )
      const messages = {
        ...s.messages,
        [convId!]: [...existing, userMsg, assistantMsg],
      }
      setStorageItem(CONVERSATIONS_KEY, conversations)
      setStorageItem(MESSAGES_KEY, messages)
      return { conversations, messages, isStreaming: true }
    })

    let fullContent = ''
    await streamMockResponse(trimmed, (chunk) => {
      fullContent += chunk
      set((s) => {
        const list = s.messages[convId!] ?? []
        const messages = {
          ...s.messages,
          [convId!]: list.map((m) =>
            m.id === assistantId ? { ...m, content: fullContent } : m,
          ),
        }
        setStorageItem(MESSAGES_KEY, messages)
        return { messages }
      })
    })

    set((s) => {
      const list = s.messages[convId!] ?? []
      const messages = {
        ...s.messages,
        [convId!]: list.map((m) =>
          m.id === assistantId ? { ...m, content: fullContent, status: 'done' as const } : m,
        ),
      }
      setStorageItem(MESSAGES_KEY, messages)
      return { messages, isStreaming: false }
    })
  },

  setSelectedModel: (modelId) => set({ selectedModel: modelId }),

  clearAll: () => {
    setStorageItem(CONVERSATIONS_KEY, [])
    setStorageItem(MESSAGES_KEY, {})
    set({ conversations: [], messages: {}, activeConversationId: null })
  },
}))
