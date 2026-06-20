export type MessageRole = 'user' | 'assistant' | 'system'
export type MessageStatus = 'sending' | 'streaming' | 'done' | 'error'

export interface Message {
  id: string
  role: MessageRole
  content: string
  createdAt: string
  status?: MessageStatus
}

export interface Conversation {
  id: string
  title: string
  updatedAt: string
  pinned?: boolean
}

export interface ModelOption {
  id: string
  label: string
  description?: string
  disabled?: boolean
}

export const DEFAULT_MODELS: ModelOption[] = [
  { id: 'gpt-4o', label: 'GPT-4o', description: 'Most capable model' },
  { id: 'gpt-4o-mini', label: 'GPT-4o mini', description: 'Fast and efficient' },
  { id: 'o1', label: 'o1', description: 'Advanced reasoning' },
]
