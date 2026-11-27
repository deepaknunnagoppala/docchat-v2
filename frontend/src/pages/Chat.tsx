import { useParams, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { Loader2, MessageSquare, Sparkles } from 'lucide-react'
import { Layout } from '../components/layout'
import { ChatArea } from '../components/chat'
import { conversationsApi } from '../utils/api'
import { useTranslation } from 'react-i18next'
import { cn } from '../utils/helpers'

export function Chat() {
  const { id } = useParams<{ id?: string }>()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [loading, setLoading] = useState(true)
  const [initialDocs, setInitialDocs] = useState<string[]>([])

  useEffect(() => {
    if (id) {
      loadConversation(id)
    } else {
      setLoading(false)
    }
  }, [id])

  const loadConversation = async (convId: string) => {
    try {
      const response = await conversationsApi.get(convId)
      setInitialDocs(response.data.document_ids || [])
    } catch (error) {
      console.error('Failed to load conversation:', error)
      navigate('/chats')
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-[calc(100vh-8rem)]">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </Layout>
    )
  }

  return (
    <Layout>
      <ChatArea conversationId={id} initialDocuments={initialDocs} />
    </Layout>
  )
}