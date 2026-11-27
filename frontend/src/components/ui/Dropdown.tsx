import { createContext, useContext, useState, useRef, useEffect, ReactNode } from 'react'
import { cn } from '../../utils/helpers'

interface DropdownContextType {
  open: boolean
  setOpen: (open: boolean) => void
  triggerRef: React.RefObject<HTMLButtonElement>
  contentRef: React.RefObject<HTMLDivElement>
}

const DropdownContext = createContext<DropdownContextType | null>(null)

function useDropdownContext() {
  const context = useContext(DropdownContext)
  if (!context) {
    throw new Error('Dropdown components must be used within Dropdown')
  }
  return context
}

interface DropdownProps {
  children: ReactNode
}

export function Dropdown({ children }: DropdownProps) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        triggerRef.current &&
        !triggerRef.current.contains(event.target as Node) &&
        contentRef.current &&
        !contentRef.current.contains(event.target as Node)
      ) {
        setOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  return (
    <DropdownContext.Provider value={{ open, setOpen, triggerRef, contentRef }}>
      <div className="relative inline-block">{children}</div>
    </DropdownContext.Provider>
  )
}

interface DropdownTriggerProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode
}

export function DropdownTrigger({ children, className, ...props }: DropdownTriggerProps) {
  const { open, setOpen, triggerRef } = useDropdownContext()

  return (
    <button
      ref={triggerRef}
      type="button"
      className={cn(
        'inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium ring-offset-background transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        className
      )}
      onClick={() => setOpen(!open)}
      aria-expanded={open}
      aria-haspopup="true"
      {...props}
    >
      {children}
    </button>
  )
}

interface DropdownContentProps extends React.HTMLAttributes<HTMLDivElement> {
  children: ReactNode
  align?: 'start' | 'end'
}

export function DropdownContent({ children, className, align = 'start', ...props }: DropdownContentProps) {
  const { open, contentRef, setOpen } = useDropdownContext()

  if (!open) return null

  return (
    <div
      ref={contentRef}
      className={cn(
        'fixed z-50 min-w-[180px] max-h-96 overflow-y-auto rounded-lg border bg-popover p-1 text-popover-foreground shadow-lg animate-slide-down',
        align === 'end' && 'right-0',
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}

interface DropdownItemProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode
  inset?: boolean
  onSelect?: () => void
}

export function DropdownItem({ children, className, inset, onSelect, onClick, ...props }: DropdownItemProps) {
  const { setOpen } = useDropdownContext()

  return (
    <button
      className={cn(
        'flex w-full items-center rounded-md px-2 py-1.5 text-sm outline-none transition-colors focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
        inset && 'pl-8',
        className
      )}
      onClick={(e) => {
        onClick?.(e)
        if (!e.defaultPrevented) {
          onSelect?.()
          setOpen(false)
        }
      }}
      {...props}
    >
      {children}
    </button>
  )
}

interface DropdownSeparatorProps extends React.HTMLAttributes<HTMLDivElement> {}

export function DropdownSeparator({ className, ...props }: DropdownSeparatorProps) {
  return (
    <div className={cn('-mx-1 my-1 h-px bg-border', className)} {...props} />
  )
}

interface DropdownLabelProps extends React.HTMLAttributes<HTMLDivElement> {
  children: ReactNode
  inset?: boolean
}

export function DropdownLabel({ children, className, inset, ...props }: DropdownLabelProps) {
  return (
    <div className={cn('px-2 py-1.5 text-xs font-semibold text-muted-foreground', inset && 'pl-8', className)} {...props}>
      {children}
    </div>
  )
}

Dropdown.displayName = 'Dropdown'
DropdownTrigger.displayName = 'DropdownTrigger'
DropdownContent.displayName = 'DropdownContent'
DropdownItem.displayName = 'DropdownItem'
DropdownSeparator.displayName = 'DropdownSeparator'
DropdownLabel.displayName = 'DropdownLabel'