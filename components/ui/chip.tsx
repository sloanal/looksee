import { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface FilterChipProps {
  selected: boolean
  onToggle: () => void
  children: ReactNode
  className?: string
}

/** Pill that switches a filter on and off, styled like the genre chips on Watch. */
export function FilterChip({ selected, onToggle, children, className }: FilterChipProps) {
  return (
    <button
      type='button'
      aria-pressed={selected}
      onClick={onToggle}
      className={cn(
        'inline-flex h-9 max-w-[16rem] flex-shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        selected
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-input bg-background text-foreground hover:bg-accent',
        className,
      )}
    >
      {children}
    </button>
  )
}
