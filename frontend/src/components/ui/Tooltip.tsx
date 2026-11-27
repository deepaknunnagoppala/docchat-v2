import { useState, useRef, useEffect, ReactNode } from 'react'
import { cn } from '../../utils/helpers'

interface TooltipProps {
  content: ReactNode
  children: ReactNode
  position?: 'top' | 'bottom' | 'left' | 'right'
  delay?: number
}

export function Tooltip({ content, children, position = 'top', delay = 200 }: TooltipProps) {
  const [visible, setVisible] = useState(false)
  const timeoutRef = useRef<NodeJS.Timeout>()
  const triggerRef = useRef<HTMLElement>(null)

  const show = () => {
    timeoutRef.current = setTimeout(() => setVisible(true), delay)
  }

  const hide = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current)
    setVisible(false)
  }

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
    }
  }, [])

  const positions = {
    top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
    bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
    left: 'right-full top-1/2 -translate-y-1/2 mr-2',
    right: 'left-full top-1/2 -translate-y-1/2 ml-2',
  }

  const arrows = {
    top: 'top-full left-1/2 -translate-x-1/2 border-t-border-transparent border-x-transparent border-t-bg-popover',
    bottom: 'bottom-full left-1/2 -translate-x-1/2 border-b-border-transparent border-x-transparent border-b-bg-popover',
    left: 'right-full top-1/2 -translate-y-1/2 border-l-border-transparent border-y-transparent border-l-bg-popover',
    right: 'left-full top-1/2 -translate-y-1/2 border-r-border-transparent border-y-transparent border-r-bg-popover',
  }

  return (
    <div
      ref={triggerRef}
      className="inline-block relative"
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
    >
      {children}
      {visible && (
        <div
          className={cn(
            'fixed z-50 px-3 py-1.5 text-xs font-medium text-popover-foreground bg-popover border border-border rounded-lg shadow-lg whitespace-nowrap animate-fade-in',
            positions[position]
          )}
          role="tooltip"
        >
          {content}
          <div
            className={cn(
              'absolute w-0 h-0 border-4',
              arrows[position]
            )}
          />
        </div>
      )}
    </div>
  )
}