import { useEffect, useRef, useState, useCallback } from 'react'
import { ChevronLeft, ChevronRight, RotateCcw, RotateCw, Minus, Plus, Download, FileText, Search, X } from 'lucide-react'
import { Button } from '../ui'
import { useTranslation } from 'react-i18next'
import { cn } from '../../utils/helpers'

// Initialize PDF.js worker
import * as pdfjsLib from 'pdfjs-dist'
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`

interface PDFViewerProps {
  url: string
  page?: number
  onPageChange?: (page: number) => void
  className?: string
}

export function PDFViewer({ url, page: initialPage = 1, onPageChange, className }: PDFViewerProps) {
  const { t } = useTranslation()
  const [page, setPage] = useState(initialPage)
  const [numPages, setNumPages] = useState(0)
  const [scale, setScale] = useState(1.0)
  const [rotation, setRotation] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<{ page: number; matches: number }[]>([])
  const [currentMatch, setCurrentMatch] = useState(0)

  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const pdfRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null)

  // Load PDF
  useEffect(() => {
    let mounted = true
    setLoading(true)
    setError(null)

    pdfjsLib.getDocument(url).promise
      .then((pdf) => {
        if (!mounted) return
        pdfRef.current = pdf
        setNumPages(pdf.numPages)
        setPage(Math.min(initialPage, pdf.numPages))
        setLoading(false)
        renderPage(Math.min(initialPage, pdf.numPages))
      })
      .catch((err) => {
        if (!mounted) return
        setError(err.message || 'Failed to load PDF')
        setLoading(false)
      })

    return () => {
      mounted = false
      pdfRef.current?.destroy()
    }
  }, [url, initialPage])

  // Sync page from props
  useEffect(() => {
    if (page !== initialPage && initialPage <= numPages) {
      setPage(initialPage)
    }
  }, [initialPage, numPages])

  // Notify parent of page change
  useEffect(() => {
    if (onPageChange && page !== initialPage) {
      onPageChange(page)
    }
  }, [page, initialPage, onPageChange])

  const renderPage = async (pageNum: number) => {
    const pdf = pdfRef.current
    const canvas = canvasRef.current
    if (!pdf || !canvas) return

    const viewport = pdf.getPage(pageNum).then((page) => {
      const viewport = page.getViewport({ scale, rotation })
      canvas.height = viewport.height
      canvas.width = viewport.width

      const context = canvas.getContext('2d')
      if (!context) return

      return page.render({ canvasContext: context, viewport })
    })

    try {
      await viewport
    } catch (err) {
      console.error('Render error:', err)
    }
  }

  const goToPage = (pageNum: number) => {
    if (pageNum >= 1 && pageNum <= numPages) {
      setPage(pageNum)
      renderPage(pageNum)
    }
  }

  const zoomIn = () => setScale((s) => Math.min(s + 0.25, 3))
  const zoomOut = () => setScale((s) => Math.max(s - 0.25, 0.5))
  const resetZoom = () => setScale(1)
  const rotateLeft = () => setRotation((r) => (r - 90) % 360)
  const rotateRight = () => setRotation((r) => (r + 90) % 360)

  const handleSearch = async () => {
    if (!searchQuery.trim() || !pdfRef.current) return

    const results: { page: number; matches: number }[] = []
    for (let i = 1; i <= numPages; i++) {
      const page = await pdfRef.current.getPage(i)
      const content = await page.getTextContent()
      const text = content.items.map((item: any) => item.str).join(' ')
      const matches = (text.toLowerCase().match(new RegExp(searchQuery.toLowerCase(), 'g')) || []).length
      if (matches > 0) {
        results.push({ page: i, matches })
      }
    }
    setSearchResults(results)
    setCurrentMatch(0)
    if (results.length > 0) {
      goToPage(results[0].page)
    }
  }

  const goToMatch = (direction: number) => {
    if (searchResults.length === 0) return
    setCurrentMatch((prev) => (prev + direction + searchResults.length) % searchResults.length)
    goToPage(searchResults[(currentMatch + direction + searchResults.length) % searchResults.length].page)
  }

  if (error) {
    return (
      <div className={cn('flex flex-col items-center justify-center h-full p-8 text-center', className)}>
        <FileText className="h-12 w-12 text-destructive mb-4" />
        <p className="text-destructive">{t('pdfLoadError')}</p>
        <p className="text-sm text-muted-foreground mt-1">{error}</p>
        <Button variant="outline" onClick={() => window.open(url, '_blank')}>
          {t('openInNewTab')}
        </Button>
      </div>
    )
  }

  return (
    <div className={cn('flex flex-col h-full bg-muted/30 rounded-xl overflow-hidden', className)}>
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 p-2 border-b bg-background/50">
        <div className="flex items-center gap-1 border-r pr-2">
          <Button variant="ghost" size="icon" onClick={goToPage} disabled={page <= 1} aria-label="Previous page">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="px-2 text-sm font-mono">
            {page} / {numPages}
          </span>
          <Button variant="ghost" size="icon" onClick={goToPage} disabled={page >= numPages} aria-label="Next page">
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex items-center gap-1 border-r px-2">
          <Button variant="ghost" size="icon" onClick={zoomOut} aria-label="Zoom out">
            <Minus className="h-4 w-4" />
          </Button>
          <span className="px-2 text-sm font-mono">{Math.round(scale * 100)}%</span>
          <Button variant="ghost" size="icon" onClick={zoomIn} aria-label="Zoom in">
            <Plus className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={resetZoom} aria-label="Reset zoom">
            <RotateCcw className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex items-center gap-1 border-r px-2">
          <Button variant="ghost" size="icon" onClick={rotateLeft} aria-label="Rotate left">
            <RotateCcw className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={rotateRight} aria-label="Rotate right">
            <RotateCw className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex-1 flex items-center justify-center">
          <div className="relative w-64">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              placeholder={t('searchInPdf')}
              className="w-full h-8 pl-8 pr-8 rounded-lg border border-input bg-background text-sm"
            />
            {searchQuery && (
              <Button variant="ghost" size="icon" className="absolute right-2" onClick={() => setSearchQuery('')} aria-label="Clear search">
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>

        {searchResults.length > 0 && (
          <div className="flex items-center gap-1 border-l pl-2 text-sm text-muted-foreground">
            <span>{currentMatch + 1} / {searchResults.length}</span>
            <Button variant="ghost" size="icon" onClick={() => goToMatch(-1)} aria-label="Previous match">
              <ChevronLeft className="h-3.5 w-3.5" />
            </Button>
            <Button variant="ghost" size="icon" onClick={() => goToMatch(1)} aria-label="Next match">
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}

        <Button variant="ghost" size="icon" onClick={() => window.open(url, '_blank')} aria-label="Download PDF">
          <Download className="h-4 w-4" />
        </Button>
      </div>

      {/* Canvas */}
      <div className="flex-1 overflow-auto p-4 flex items-center justify-center" ref={containerRef}>
        {loading ? (
          <div className="flex flex-col items-center gap-4 text-muted-foreground">
            <div className="h-8 w-8 animate-spin border-2 border-primary border-t-transparent rounded-full" />
            <span>{t('loadingPdf')}</span>
          </div>
        ) : (
          <div className="relative" style={{ transform: `rotate(${rotation}deg)` }}>
            <canvas ref={canvasRef} className="shadow-lg bg-white dark:bg-gray-800" />
          </div>
        )}
      </div>
    </div>
  )
}