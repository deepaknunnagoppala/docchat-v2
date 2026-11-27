import { FileText, MoreVertical, Trash2, RefreshCw, Download, AlertCircle, Clock, CheckCircle, Loader2 } from 'lucide-react'
import { Badge } from '../ui'
import { formatBytes, formatRelativeTime } from '../../utils/helpers'
import { useTranslation } from 'react-i18next'
import { cn } from '../../utils/helpers'
import { useUIStore } from '../../stores/uiStore'
import { documentsApi } from '../../utils/api'

interface DocumentCardProps {
  document: {
    id: string
    title: string
    original_filename: string
    file_size: number
    page_count: number
    chunk_count: number
    status: string
    error_message?: string
    created_at: string
    updated_at: string
  }
  onDelete?: () => void
  onReindex?: () => void
  onDownload?: () => void
}

export function DocumentCard({ document, onDelete, onReindex, onDownload }: DocumentCardProps) {
  const { t } = useTranslation()
  const { addToast } = useUIStore()

  const statusConfig = {
    ready: { label: t('ready'), variant: 'success' as const, icon: CheckCircle },
    pending: { label: t('pending'), variant: 'warning' as const, icon: Clock },
    indexing: { label: t('processing'), variant: 'default' as const, icon: Loader2 },
    error: { label: t('errorStatus'), variant: 'destructive' as const, icon: AlertCircle },
  }

  const status = statusConfig[document.status as keyof typeof statusConfig] || statusConfig.pending
  const StatusIcon = status.icon

  const handleDelete = async () => {
    if (onDelete) onDelete()
    else {
      try {
        await documentsApi.delete(document.id)
        addToast({ type: 'success', title: t('deleteSuccess') })
      } catch {
        addToast({ type: 'error', title: t('deleteFailed') })
      }
    }
  }

  const handleReindex = async () => {
    if (onReindex) onReindex()
    else {
      try {
        await documentsApi.reindex(document.id)
        addToast({ type: 'success', title: t('reindexStarted') })
      } catch {
        addToast({ type: 'error', title: t('reindexFailed') })
      }
    }
  }

  const handleDownload = async () => {
    if (onDownload) onDownload()
    else {
      try {
        const response = await documentsApi.download(document.id)
        window.open(response.data.url, '_blank')
      } catch {
        addToast({ type: 'error', title: t('deleteFailed') })
      }
    }
  }

  return (
    <div className="group relative flex flex-col h-full border rounded-xl bg-card overflow-hidden transition-shadow hover:shadow-md">
      <div className="p-4 flex-1 flex flex-col">
        <div className="flex items-start justify-between gap-4 mb-3">
          <div className="flex-1 min-w-0">
            <h3 className="font-medium text-foreground truncate">{document.title}</h3>
            <p className="text-xs text-muted-foreground truncate mt-1">{document.original_filename}</p>
          </div>
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onClick={handleDownload}
              className="p-1.5 rounded hover:bg-accent transition-colors"
              aria-label={t('downloadDocument')}
            >
              <Download className="h-4 w-4" />
            </button>
            <button
              onClick={handleReindex}
              disabled={document.status === 'indexing'}
              className="p-1.5 rounded hover:bg-accent transition-colors disabled:opacity-50"
              aria-label={t('reindexDocument')}
            >
              <RefreshCw className="h-4 w-4" />
            </button>
            <button
              onClick={handleDelete}
              className="p-1.5 rounded hover:bg-accent text-destructive hover:text-destructive transition-colors"
              aria-label={t('deleteDocument')}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs text-muted-foreground mb-3">
          <span className="flex items-center gap-1">
            <FileText className="h-3.5 w-3.5" />
            {document.page_count} {t('documentPages')}
          </span>
          <span className="flex items-center gap-1">
            {formatBytes(document.file_size)}
          </span>
        </div>

        <div className="mt-auto flex items-center justify-between">
          <Badge variant={status.variant} className="gap-1">
            <StatusIcon className="h-3 w-3" />
            {status.label}
          </Badge>
          <span className="text-xs text-muted-foreground">{formatRelativeTime(document.created_at)}</span>
        </div>

        {document.status === 'error' && document.error_message && (
          <div className="mt-3 p-2 bg-destructive/10 border border-destructive/20 rounded-lg text-xs text-destructive">
            {document.error_message}
          </div>
        )}
      </div>
    </div>
  )
}