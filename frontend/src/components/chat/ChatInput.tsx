import { useState, useRef, useEffect, FormEvent } from 'react'
import { Send, Paperclip, Mic, X } from 'lucide-react'
import { Button, Input } from '../ui'
import { useTranslation } from 'react-i18next'
import { cn } from '../../utils/helpers'

interface ChatInputProps {
  onSend: (message: string, files?: File[]) => void
  disabled?: boolean
  placeholder?: string
}

export function ChatInput({ onSend, disabled, placeholder }: ChatInputProps) {
  const { t } = useTranslation()
  const [message, setMessage] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [showFilePreview, setShowFilePreview] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`
    }
  }, [message])

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!message.trim() && files.length === 0) return
    if (disabled) return

    onSend(message.trim(), files.length > 0 ? files : undefined)
    setMessage('')
    setFiles([])
    setShowFilePreview(false)
    textareaRef.current?.focus()
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newFiles = Array.from(e.target.files || [])
    const validFiles = newFiles.filter((f) => f.type === 'application/pdf')
    if (validFiles.length !== newFiles.length) {
      // Show error for invalid files
    }
    setFiles((prev) => [...prev, ...validFiles].slice(0, 5)) // Max 5 files
    setShowFilePreview(true)
    e.currentTarget.value = ''
  }

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index))
  }

  return (
    <form onSubmit={handleSubmit} className="w-full">
      {/* File attachments preview */}
      {(files.length > 0 || showFilePreview) && (
        <div className="flex flex-wrap gap-2 mb-3 animate-slide-down">
          {files.map((file, index) => (
            <span key={`${file.name}-${index}`} className="flex items-center gap-1.5 px-2 py-1 bg-muted rounded-lg text-xs">
              <Paperclip className="h-3.5 w-3.5" />
              <span className="truncate max-w-[150px]">{file.name}</span>
              <button
                type="button"
                onClick={() => removeFile(index)}
                className="p-0.5 rounded hover:bg-background/50 transition-colors"
                aria-label="Remove file"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="flex items-end gap-2">
        <div className="flex-1 relative">
          <textarea
            ref={textareaRef}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={placeholder || t('askQuestion')}
            disabled={disabled}
            rows={1}
            className={cn(
              'w-full min-h-[48px] max-h-[200px] px-4 py-3 pr-12 rounded-xl border border-input bg-background text-sm',
              'placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring',
              'resize-none disabled:opacity-50 disabled:cursor-not-allowed'
            )}
            aria-label={t('askQuestion')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                handleSubmit(e)
              }
            }}
          />
          <div className="absolute right-3 bottom-3 flex items-center gap-1">
            <label className="p-1.5 rounded hover:bg-accent transition-colors cursor-pointer" aria-label="Attach file">
              <Paperclip className="h-5 w-5 text-muted-foreground" />
              <input
                type="file"
                accept=".pdf"
                multiple
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
            <Button
              type="submit"
              size="icon"
              disabled={disabled || (!message.trim() && files.length === 0)}
              className="h-8 w-8 rounded-full"
              aria-label={t('send')}
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      <p className="text-xs text-muted-foreground text-center mt-2">
        {t('enterToSend')}
      </p>
    </form>
  )
}