import { useQuery } from '@tanstack/react-query'
import { FileText, MessageSquare, Plus, Loader2, Clock, CheckCircle, AlertCircle } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui'
import { DocumentList } from '../components/document'
import { conversationsApi, documentsApi } from '../utils/api'
import { useTranslation } from 'react-i18next'
import { formatRelativeTime } from '../utils/helpers'
import { cn } from '../utils/helpers'

export function Dashboard() {
  const { t } = useTranslation()

  const { data: docsData } = useQuery({
    queryKey: ['documents', 'dashboard'],
    queryFn: () => documentsApi.list({ page_size: 5 }),
  })

  const { data: convsData } = useQuery({
    queryKey: ['conversations', 'dashboard'],
    queryFn: () => conversationsApi.list({ page_size: 5 }),
  })

  const recentDocs = docsData?.documents || []
  const recentConvs = convsData?.conversations || []

  const stats = [
    {
      label: t('totalDocuments'),
      value: docsData?.total || 0,
      icon: FileText,
      color: 'text-blue-500',
    },
    {
      label: t('totalChats'),
      value: convsData?.total || 0,
      icon: MessageSquare,
      color: 'text-green-500',
    },
    {
      label: t('documentsReady'),
      value: recentDocs.filter((d: any) => d.status === 'ready').length,
      icon: CheckCircle,
      color: 'text-emerald-500',
    },
    {
      label: t('documentsProcessing'),
      value: recentDocs.filter((d: any) => d.status === 'indexing').length,
      icon: Loader2,
      color: 'text-amber-500',
    },
  ]

  return (
    <div className="space-y-6">
      {/* Welcome */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{t('welcomeBack')}</h1>
        <p className="text-muted-foreground mt-1">{t('dashboardSubtitle')}</p>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon
          return (
            <Card key={stat.label}>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">{stat.label}</p>
                    <p className="text-3xl font-bold mt-1">{stat.value}</p>
                  </div>
                  <div className={cn('p-3 rounded-xl', stat.color + '/10')}>
                    <Icon className={cn('h-6 w-6', stat.color)} />
                  </div>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Quick Actions */}
      <div className="flex flex-wrap gap-3">
        <Card className="flex-1 min-w-[200px] cursor-pointer hover:shadow-md transition-shadow" onClick={() => window.location.href = '/documents'}>
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10 text-primary">
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <p className="font-medium">{t('uploadDocument')}</p>
                <p className="text-sm text-muted-foreground">{t('addNewPdf')}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="flex-1 min-w-[200px] cursor-pointer hover:shadow-md transition-shadow" onClick={() => window.location.href = '/chats/new'}>
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-green-500/10 text-green-500">
                <MessageSquare className="h-5 w-5" />
              </div>
              <div>
                <p className="font-medium">{t('newChat')}</p>
                <p className="text-sm text-muted-foreground">{t('startNewConversation')}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Documents */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>{t('recentDocuments')}</CardTitle>
            <a href="/documents" className="text-sm text-primary hover:underline">{t('viewAll')}</a>
          </CardHeader>
          <CardContent className="p-0">
            {recentDocs.length === 0 ? (
              <div className="p-6 text-center text-muted-foreground">
                <p>{t('noDocumentsYet')}</p>
                <a href="/documents" className="text-primary hover:underline mt-2 inline-block">{t('uploadFirst')}</a>
              </div>
            ) : (
              <div className="divide-y">
                {recentDocs.map((doc: any) => (
                  <div key={doc.id} className="p-4 hover:bg-muted/50 transition-colors flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={cn('p-2 rounded-lg', doc.status === 'ready' ? 'bg-emerald-500/10 text-emerald-500' : doc.status === 'indexing' ? 'bg-amber-500/10 text-amber-500' : 'bg-red-500/10 text-red-500')}>
                        {doc.status === 'ready' && <CheckCircle className="h-5 w-5" />}
                        {doc.status === 'indexing' && <Loader2 className="h-5 w-5 animate-spin" />}
                        {doc.status === 'error' && <AlertCircle className="h-5 w-5" />}
                        {doc.status === 'pending' && <Clock className="h-5 w-5" />}
                      </div>
                      <div>
                        <p className="font-medium truncate max-w-[200px]">{doc.title}</p>
                        <p className="text-xs text-muted-foreground">{doc.page_count} pages • {formatRelativeTime(doc.created_at)}</p>
                      </div>
                    </div>
                    <span className="text-xs text-muted-foreground">{doc.status}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Conversations */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>{t('recentChats')}</CardTitle>
            <a href="/chats" className="text-sm text-primary hover:underline">{t('viewAll')}</a>
          </CardHeader>
          <CardContent className="p-0">
            {recentConvs.length === 0 ? (
              <div className="p-6 text-center text-muted-foreground">
                <p>{t('noChatsYet')}</p>
                <a href="/chats/new" className="text-primary hover:underline mt-2 inline-block">{t('startNewChat')}</a>
              </div>
            ) : (
              <div className="divide-y">
                {recentConvs.map((conv: any) => (
                  <div key={conv.id} className="p-4 hover:bg-muted/50 transition-colors cursor-pointer" onClick={() => window.location.href = `/chats/${conv.id}`}>
                    <p className="font-medium truncate max-w-[200px] mb-1">{conv.title}</p>
                    <p className="text-xs text-muted-foreground">{formatRelativeTime(conv.updated_at)}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}