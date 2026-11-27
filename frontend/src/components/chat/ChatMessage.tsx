import { formatRelativeTime } from '../../utils/helpers'
import { Copy, Check, MessageSquare, FileText, ChevronDown, ChevronUp, ExternalLink } from 'lucide-react'
import { Badge } from '../ui'
import { cn } from '../../utils/helpers'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeRaw from 'rehype-raw'
import { useTranslation } from 'react-i18next'

interface SourceReference {
  doc_id: string
  doc_title: string
  page: number
  chunk: number
  score: number
  text: string
}

interface ChatMessageProps {
  role: 'user' | 'assistant'
  content: string
  sources?: SourceReference[]
  timestamp?: string
  streaming?: boolean
  onCopy?: () => void
}

export function ChatMessage({ role, content, sources, timestamp, streaming, onCopy }: ChatMessageProps) {
  const { t } = useTranslation()
  const [showSources, setShowSources] = useState(false)
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    navigator.clipboard.writeText(content)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
    onCopy?.()
  }

  return (
    <div className={cn('flex gap-3', role === 'user' ? 'justify-end' : 'justify-start')}>
      <div
        className={cn(
          'max-w-[75%] rounded-2xl px-4 py-3',
          role === 'user'
            ? 'bg-primary text-primary-foreground rounded-tr-sm'
            : 'bg-muted rounded-tl-sm'
        )}
      >
        {role === 'assistant' && (
          <div className="flex items-center gap-2 mb-2 text-xs text-muted-foreground">
            <MessageSquare className="h-3.5 w-3.5" />
            <span>{t('assistant')}</span>
            {streaming && <span className="animate-pulse-soft text-primary">●</span>}
          </div>
        )}

        <div className={cn('prose prose-sm dark:prose-invert max-w-none', role === 'user' && 'text-primary-foreground')}>
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            rehypePlugins={[rehypeRaw]}
            components={{
              code: ({ children, ...props }) => (
                <pre className="bg-muted/50 p-3 rounded-lg overflow-x-auto text-xs">
                  <code {...props}>{children}</code>
                </pre>
              ),
            }}
          >
            {content}
          </ReactMarkdown>
        </div>

        {/* Sources */}
        {sources && sources.length > 0 && (
          <div className="mt-3 border-t pt-3">
            <button
              onClick={() => setShowSources(!showSources)}
              className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
              aria-expanded={showSources}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>{t('citationPrefix')} ({sources.length})</span>
              {showSources ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>

            {showSources && (
              <div className="mt-2 space-y-2 max-h-60 overflow-y-auto scrollbar-thin">
                {sources.map((source, index) => (
                  <div
                    key={`${source.doc_id}-${source.chunk}`}
                    className="p-2 bg-background/50 rounded-lg border text-xs"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-medium truncate pr-2">{source.doc_title}</span>
                      <div className="flex items-center gap-1.5">
                        <Badge variant="outline" className="px-1.5 py-0.5 text-[10px]">
                          p. {source.page}
                        </Badge>
                        <Badge variant="outline" className="px-1.5 py-0.5 text-[10px]">
                          {Math.round(source.score * 100)}%
                        </Badge>
                      </div>
                    </div>
                    <p className="text-muted-foreground line-clamp-2">{source.text}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {timestamp && (
          <div className="mt-2 flex items-center justify-end gap-2 text-[10px] text-muted-foreground">
            <span>{formatRelativeTime(timestamp)}</span>
            <button
              onClick={handleCopy}
              className="flex items-center gap-1 p-1 rounded hover:bg-background/50 transition-colors"
              aria-label="Copy message"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-green-500" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

// Need to import useState
import { useState } from 'react'