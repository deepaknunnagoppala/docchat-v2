import { useState, useCallback, useRef } from 'react'
import { FileText, Upload, X, Loader2, CheckCircle, AlertCircle } from 'lucide-react'
import { Button, Input, Card, CardContent } from '../ui'
import { documentsApi } from '../../utils/api'
import { useUIStore } from '../../stores/uiStore'
import { useTranslation } from 'react-i18next'
import { cn } from '../../utils/helpers'

interface DocumentUploadProps {
  onSuccess?: () => void
  className?: string
}

export function DocumentUpload({ onSuccess, className }: DocumentUploadProps) {
  const { t } = useTranslation()
  const { addToast } = useUIStore()
  const [dragActive, setDragActive] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileSelect = useCallback((files: FileList | null) => {
    if (!files || files.length === 0) return

    const file = files[0]
    if (file.type !== 'application/pdf') {
      setError(t('invalidFileType') || 'Only PDF files are allowed')
      return
    }

    const maxSize = 50 * 1024 * 1024 // 50 MB
    if (file.size > maxSize) {
      setError(t('fileTooLarge') || 'File size exceeds 50 MB limit')
      return
    }

    uploadFile(file)
  }, [])

  const uploadFile = async (file: File) => {
    setUploading(true)
    setProgress(0)
    setError(null)

    try {
      await documentsApi.upload(file, setProgress)
      addToast({ type: 'success', title: t('uploadSuccess') })
      onSuccess?.()
    } catch (err: any) {
      const message = err.response?.data?.detail || t('uploadFailed')
      setError(message)
      addToast({ type: 'error', title: t('uploadFailed'), message })
    } finally {
      setUploading(false)
      setProgress(0)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true)
    } else if (e.type === 'dragleave') {
      setDragActive(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    handleFileSelect(e.dataTransfer.files)
  }

  const handleClick = () => fileInputRef.current?.click()

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    handleFileSelect(e.target.files)
  }

  return (
    <Card className={cn('border-dashed transition-colors', dragActive && 'border-primary bg-primary/5', className)}>
      <CardContent className="pt-6">
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf"
          onChange={handleChange}
          className="hidden"
          id="file-upload"
          disabled={uploading}
        />

        <div
          className={cn(
            'flex flex-col items-center justify-center p-8 text-center border-2 border-dashed rounded-xl transition-colors cursor-pointer',
            dragActive ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50',
            uploading && 'pointer-events-none opacity-70'
          )}
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          onClick={handleClick}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && handleClick()}
        >
          {uploading ? (
            <div className="flex flex-col items-center gap-4">
              <Loader2 className="h-10 w-10 text-primary animate-spin" />
              <div className="w-full max-w-xs space-y-2">
                <div className="h-2 bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <p className="text-sm text-muted-foreground">{t('uploading')} {progress}%</p>
              </div>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center gap-3 text-destructive">
              <AlertCircle className="h-10 w-10" />
              <p className="text-sm">{error}</p>
              <Button variant="outline" size="sm" onClick={() => { setError(null); fileInputRef.current?.click() }}>
                {t('retry')}
              </Button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3">
              <div className="p-3 rounded-full bg-primary/10 text-primary">
                <Upload className="h-8 w-8" />
              </div>
              <div>
                <p className="text-lg font-medium">{t('dragDrop')}</p>
                <p className="text-sm text-muted-foreground mt-1">{t('orClickToBrowse')}</p>
              </div>
              <p className="text-xs text-muted-foreground">PDF • Max 50MB</p>
            </div>
          )}
        </div>

        {uploading && progress === 100 && (
          <div className="mt-4 flex items-center justify-center gap-2 text-green-600 dark:text-green-400 animate-fade-in">
            <CheckCircle className="h-5 w-5" />
            <span className="text-sm font-medium">{t('uploadComplete')}</span>
          </div>
        )}
      </CardContent>
    </Card>
  )
}