import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { MessageList } from '@/components/chat/MessageList'
import { EmptyState } from '@/components/chat/EmptyState'
import { InputBar } from '@/components/chat/InputBar'
import { useChatStore } from '@/stores/chatStore'
import { DEFAULT_MODELS } from '@/types/chat'

export function ChatPage() {
  const navigate = useNavigate()
  const { conversationId } = useParams()
  const [input, setInput] = useState('')

  const conversations = useChatStore((s) => s.conversations)
  const messages = useChatStore((s) => s.messages)
  const activeConversationId = useChatStore((s) => s.activeConversationId)
  const isStreaming = useChatStore((s) => s.isStreaming)
  const selectedModel = useChatStore((s) => s.selectedModel)
  const hydrate = useChatStore((s) => s.hydrate)
  const createConversation = useChatStore((s) => s.createConversation)
  const selectConversation = useChatStore((s) => s.selectConversation)
  const deleteConversation = useChatStore((s) => s.deleteConversation)
  const sendMessage = useChatStore((s) => s.sendMessage)
  const setSelectedModel = useChatStore((s) => s.setSelectedModel)

  useEffect(() => {
    hydrate()
  }, [hydrate])

  useEffect(() => {
    if (conversationId) {
      selectConversation(conversationId)
    }
  }, [conversationId, selectConversation])

  const currentMessages = activeConversationId ? (messages[activeConversationId] ?? []) : []
  const isWelcome = currentMessages.length === 0

  const handleNewChat = () => {
    const id = createConversation()
    navigate(`/chat/${id}`)
  }

  const handleSelectConversation = (id: string) => {
    selectConversation(id)
    navigate(`/chat/${id}`)
  }

  const handleSend = async () => {
    const text = input.trim()
    if (!text || isStreaming) return

    if (!activeConversationId) {
      const id = createConversation()
      navigate(`/chat/${id}`)
    }

    setInput('')
    await sendMessage(text)
  }

  const handleSuggestion = async (text: string) => {
    if (!activeConversationId) {
      const id = createConversation()
      navigate(`/chat/${id}`)
    }
    await sendMessage(text)
  }

  const handleCopy = (messageId: string) => {
    const msg = currentMessages.find((m) => m.id === messageId)
    if (msg) navigator.clipboard.writeText(msg.content)
  }

  return (
    <AppShell
      conversations={conversations}
      activeConversationId={activeConversationId}
      selectedModel={selectedModel}
      onNewChat={handleNewChat}
      onSelectConversation={handleSelectConversation}
      onDeleteConversation={deleteConversation}
      onModelChange={setSelectedModel}
    >
      {isWelcome ? (
        <EmptyState onSuggestionClick={handleSuggestion} />
      ) : (
        <MessageList
          messages={currentMessages}
          isStreaming={isStreaming}
          onCopy={handleCopy}
        />
      )}

      <InputBar
        value={input}
        onChange={setInput}
        onSend={handleSend}
        disabled={isStreaming}
        loading={isStreaming}
        models={DEFAULT_MODELS}
        selectedModel={selectedModel}
        onModelChange={setSelectedModel}
      />
    </AppShell>
  )
}
