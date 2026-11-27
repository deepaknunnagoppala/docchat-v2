import { useState, useRef, useEffect, useCallback } from 'react'
import { Loader2, MessageSquare, Sparkles } from 'lucide-react'
import { ChatMessage } from './ChatMessage'
import { ChatInput } from './ChatInput'
import { conversationsApi, chatApi } from '../../utils/api'
import { useUIStore } from '../../stores/uiStore'
import { useTranslation } from 'react-i18next'
import { cn } from '../../utils/helpers'

interface ChatAreaProps {
  conversationId?: string
  initialDocuments?: string[]
}

export function ChatArea({ conversationId, initialDocuments = [] }: ChatAreaProps) {
  const { t } = useTranslation()
  const { addToast, setRightPanelOpen } = useUIStore()
  const [messages, setMessages] = useState<any[]>([])
  const [streaming, setStreaming] = useState(false)
  const [currentConversationId, setCurrentConversationId] = useState(conversationId || '')
  const [selectedDocIds, setSelectedDocIds] = useState(initialDocuments)
  const [showDocSelector, setShowDocSelector] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  // Load conversation messages
  const loadMessages = useCallback(async () => {
    if (!currentConversationId) return
    try {
      const response = await conversationsApi.messages(currentConversationId, { page_size: 100 })
      setMessages(response.data.messages.reverse()) // Oldest first
    } catch (error) {
      console.error('Failed to load messages:', error)
    }
  }, [currentConversationId])

  useEffect(() => {
    loadMessages()
  }, [loadMessages])

  // Scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, streaming])

  const handleSend = async (message: string, files?: File[]) => {
    if (streaming) return

    // Add user message optimistically
    const userMessage = {
      id: `temp-${Date.now()}`,
      role: 'user' as const,
      content: message,
      timestamp: new Date().toISOString(),
      sources: [],
    }
    setMessages((prev) => [...prev, userMessage])
    setStreaming(true)

    try {
      const eventSource = chatApi.stream({
        message,
        conversation_id: currentConversationId || undefined,
        document_ids: selectedDocIds.length > 0 ? selectedDocIds : undefined,
      })

      let assistantMessage = ''
      let sources: any[] = []
      let finalConversationId = currentConversationId

      eventSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)
          switch (data.type) {
            case 'conversation_id':
              finalConversationId = data.data
              setCurrentConversationId(data.data)
              break
            case 'sources':
              sources = data.data
              break
            case 'content':
              assistantMessage += data.data
              // Update streaming message
              setMessages((prev) => {
                const last = prev[prev.length - 1]
                if (last && last.id.startsWith('temp-assistant')) {
                  return [...prev.slice(0, -1), { ...last, content: assistantMessage, streaming: true }]
                }
                return [...prev, { id: 'temp-assistant', role: 'assistant', content: assistantMessage, streaming: true, sources: [] }]
              })
              break
            case 'done':
              // Replace temp message with final
              setMessages((prev) => {
                const filtered = prev.filter((m) => !m.id.startsWith('temp-assistant'))
                return [...filtered, data.data]
              })
              setStreaming(false)
              eventSource.close()
              break
            case 'error':
              addToast({ type: 'error', title: t('error'), message: data.data })
              setStreaming(false)
              eventSource.close()
              break
          }
        } catch (e) {
          console.error('SSE parse error:', e)
        }
      }

      eventSource.onerror = () => {
        setStreaming(false)
        eventSource.close()
      }

    } catch (error) {
      setStreaming(false)
      addToast({ type: 'error', title: t('error'), message: 'Failed to send message' })
    }
  }

  const handleNewChat = () => {
    setCurrentConversationId('')
    setMessages([])
    setSelectedDocIds([])
  }

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)] min-h-[500px]">
      {/* Chat header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <MessageSquare className="h-6 w-6 text-primary" />
          <div>
            <h2 className="text-lg font-semibold">
              {currentConversationId ? 'Conversation' : t('newConversation')}
            </h2>
            <p className="text-sm text-muted-foreground">
              {selectedDocIds.length > 0
                ? `${selectedDocIds.length} document${selectedDocIds.length > 1 ? 's' : ''} selected`
                : t('allDocuments')}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowDocSelector(true)}
            className="gap-1"
          >
            <FileText className="h-4 w-4" />
            {t('selectDocuments')}
          </Button>
          <Button variant="ghost" size="icon" onClick={handleNewChat} aria-label={t('newConversation')}>
            <Sparkles className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto space-y-4 pb-4 scrollbar-thin" role="log" aria-live="polite">
        {messages.length === 0 && !streaming && (
          <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground">
            <MessageSquare className="h-12 w-12 mb-4 opacity-50" />
            <h3 className="text-lg font-medium mb-2">{t('startChatting')}</h3>
            <p className="max-w-xs">{t('noConversations')}</p>
          </div>
        )}
        {messages.map((msg) => (
          <ChatMessage
            key={msg.id}
            role={msg.role}
            content={msg.content}
            sources={msg.sources}
            timestamp={msg.created_at || msg.timestamp}
            streaming={msg.streaming}
          />
        ))}
        {streaming && (
          <div className="flex justify-start">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>{t('thinking')}</span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="border-t pt-4">
        <ChatInput
          onSend={handleSend}
          disabled={streaming}
          placeholder={t('askQuestion')}
        />
      </div>

      {/* Document selector modal */}
      {/* TODO: Implement document selector modal */}
    </div>
  )
}