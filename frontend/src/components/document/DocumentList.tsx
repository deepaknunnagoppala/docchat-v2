import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Loader2, LayoutGrid, List } from 'lucide-react'
import { Button } from '../ui'
import { DocumentCard } from './DocumentCard'
import { DocumentUpload } from './DocumentUpload'
import { documentsApi } from '../../utils/api'
import { useUIStore } from '../../stores/uiStore'
import { useTranslation } from 'react-i18next'
import { cn } from '../../utils/helpers'

export function DocumentList() {
  const { t } = useTranslation()
  const { addToast } = useUIStore()
  const queryClient = useQueryClient()
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [page, setPage] = useState(1)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['documents', page],
    queryFn: () => documentsApi.list({ page, page_size: 12 }),
    placeholderData: (previousData) => previousData,
  })

  const deleteMutation = useMutation({
    mutationFn: (docId: string) => documentsApi.delete(docId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] })
      addToast({ type: 'success', title: t('deleteSuccess') })
    },
    onError: () => addToast({ type: 'error', title: t('deleteFailed') }),
  })

  const reindexMutation = useMutation({
    mutationFn: (docId: string) => documentsApi.reindex(docId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] })
      addToast({ type: 'success', title: t('reindexStarted') })
    },
    onError: () => addToast({ type: 'error', title: t('reindexFailed') }),
  })

  const handleUploadSuccess = () => {
    queryClient.invalidateQueries({ queryKey: ['documents'] })
  }

  if (isLoading && !data) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <p className="text-destructive mb-4">Failed to load documents</p>
        <Button onClick={() => refetch()}>Retry</Button>
      </div>
    )
  }

  const documents = data?.documents || []
  const total = data?.total || 0
  const totalPages = Math.ceil(total / 12)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{t('documents')}</h1>
          <p className="text-muted-foreground">{total} {t('documentsCount')}</p>
        </div>
        <DocumentUpload onSuccess={handleUploadSuccess} />
      </div>

      {/* View controls */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Button
            variant={viewMode === 'grid' ? 'secondary' : 'outline'}
            size="icon"
            onClick={() => setViewMode('grid')}
            aria-label="Grid view"
          >
            <LayoutGrid className="h-4 w-4" />
          </Button>
          <Button
            variant={viewMode === 'list' ? 'secondary' : 'outline'}
            size="icon"
            onClick={() => setViewMode('list')}
            aria-label="List view"
          >
            <List className="h-4 w-4" />
          </Button>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
            >
              Previous
            </Button>
            <span className="text-sm text-muted-foreground">
              Page {page} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
            >
              Next
            </Button>
          </div>
        )}
      </div>

      {/* Documents */}
      {documents.length === 0 ? (
        <div className="text-center py-12 border-2 border-dashed rounded-xl">
          <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-medium mb-2">{t('noDocuments')}</h3>
          <p className="text-muted-foreground mb-4">{t('uploadFirst')}</p>
          <DocumentUpload onSuccess={handleUploadSuccess} className="max-w-xs" />
        </div>
      ) : (
        <div
          className={cn(
            'transition-all duration-300',
            viewMode === 'grid'
              ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4'
              : 'space-y-3'
          )}
        >
          {documents.map((doc) => (
            <DocumentCard
              key={doc.id}
              document={doc}
              onDelete={() => deleteMutation.mutate(doc.id)}
              onReindex={() => reindexMutation.mutate(doc.id)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

// Need to import useState
import { useState } from 'react'