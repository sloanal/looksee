'use client'

import { KeyboardEvent, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown } from 'lucide-react'
import { useTags } from '@/components/useTags'
import { cn } from '@/lib/utils'

interface TagSelectProps {
  id?: string
  value: string[]
  onChange: (tagIds: string[]) => void
  'aria-label'?: string
  /** Classes for the button, which otherwise matches `Select`. */
  className?: string
}

const PANEL_WIDTH = 256
const PANEL_MAX_HEIGHT = 320
const EDGE_GAP = 16
/** Room for the fixed bottom nav, so the last option never sits under it. */
const BOTTOM_GAP = 96

type PanelPosition = {
  left: number
  width: number
  maxHeight: number
  top: number
  transform?: string
}

/**
 * Multi-select for the viewer's tags, styled like `Select`. The menu stays open
 * while you tick tags. It is drawn at the body because Browse keeps this in a
 * sideways-scrolling row that would clip it.
 */
export function TagSelect(
  { id, value, onChange, 'aria-label': ariaLabel, className }: TagSelectProps,
) {
  const { tags } = useTags()
  const [position, setPosition] = useState<PanelPosition | null>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const isOpen = position !== null

  const place = useCallback(() => {
    const rect = buttonRef.current?.getBoundingClientRect()
    if (!rect) return
    const width = Math.min(Math.max(rect.width, PANEL_WIDTH), window.innerWidth - EDGE_GAP * 2)
    const left = Math.max(EDGE_GAP, Math.min(rect.left, window.innerWidth - width - EDGE_GAP))
    const below = window.innerHeight - rect.bottom - BOTTOM_GAP
    const above = rect.top - EDGE_GAP
    const opensUp = below < 200 && above > below
    setPosition({
      left,
      width,
      maxHeight: Math.min(PANEL_MAX_HEIGHT, opensUp ? above : below),
      ...(opensUp
        ? { top: rect.top - 6, transform: 'translateY(-100%)' }
        : { top: rect.bottom + 6 }),
    })
  }, [])

  const close = useCallback((returnFocus: boolean) => {
    setPosition(null)
    if (returnFocus) buttonRef.current?.focus()
  }, [])

  useEffect(() => {
    if (!isOpen) return
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node
      if (panelRef.current?.contains(target) || buttonRef.current?.contains(target)) return
      close(false)
    }
    const onScroll = (event: Event) => {
      if (!panelRef.current?.contains(event.target as Node)) place()
    }
    document.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', place)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', place)
    }
  }, [isOpen, close, place])

  // Picking a tag can resize the button or move it down the page.
  useLayoutEffect(() => {
    if (isOpen) place()
  }, [isOpen, value, place])

  // Hand the keyboard to the menu, on the first ticked tag if there is one.
  useLayoutEffect(() => {
    if (!isOpen) return
    const panel = panelRef.current
    const target = panel?.querySelector<HTMLElement>('[role="option"][aria-selected="true"]') ??
      panel?.querySelector<HTMLElement>('[role="option"]') ?? panel
    target?.focus({ preventScroll: true })
  }, [isOpen])

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape' || event.key === 'Tab') {
      event.preventDefault()
      close(true)
      return
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    const options = Array.from(
      panelRef.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? [],
    )
    if (options.length === 0) return
    const step = event.key === 'ArrowDown' ? 1 : -1
    const index = options.indexOf(document.activeElement as HTMLElement)
    options[(index + step + options.length) % options.length].focus()
  }

  const toggle = (tagId: string) =>
    onChange(value.includes(tagId) ? value.filter((other) => other !== tagId) : [...value, tagId])

  const only = value.length === 1 ? tags.find((tag) => tag.id === value[0]) : undefined
  const summary = value.length === 0
    ? 'All Tags'
    : only?.name ?? `${value.length} ${value.length === 1 ? 'tag' : 'tags'}`

  return (
    <>
      <button
        ref={buttonRef}
        id={id}
        type='button'
        aria-label={ariaLabel ? `${ariaLabel}: ${summary}` : undefined}
        aria-haspopup='listbox'
        aria-expanded={isOpen}
        onClick={() => (isOpen ? close(false) : place())}
        className={cn(
          'flex h-11 min-w-0 items-center gap-2 rounded-lg border bg-background pl-3.5 pr-3 text-left text-base text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:text-sm',
          value.length > 0 ? 'border-primary font-medium' : 'border-input',
          className,
        )}
      >
        <span className='min-w-0 flex-1 truncate'>{summary}</span>
        <ChevronDown className='h-4 w-4 flex-shrink-0 text-muted-foreground' aria-hidden />
      </button>

      {position && createPortal(
        <div
          ref={panelRef}
          tabIndex={-1}
          onKeyDown={handleKeyDown}
          style={position}
          className='fixed z-50 flex flex-col overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-pop focus:outline-none'
        >
          {tags.length === 0
            ? (
              <p className='px-4 py-3.5 text-sm text-muted-foreground'>
                No tags yet. Open the menu on any title to add one.
              </p>
            )
            : (
              <>
                <div
                  role='listbox'
                  aria-multiselectable='true'
                  aria-label='Your tags'
                  className='min-h-0 flex-1 overflow-y-auto overscroll-contain py-1'
                >
                  {tags.map((tag) => {
                    const selected = value.includes(tag.id)
                    return (
                      <button
                        key={tag.id}
                        type='button'
                        role='option'
                        aria-selected={selected}
                        onClick={() => toggle(tag.id)}
                        className='flex min-h-[44px] w-full items-center gap-3 px-3.5 py-2 text-left text-sm transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none'
                      >
                        <span
                          aria-hidden
                          className={cn(
                            'flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-[4px] border transition-colors',
                            selected
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'border-input bg-background',
                          )}
                        >
                          {selected && <Check className='h-3.5 w-3.5' strokeWidth={3} />}
                        </span>
                        <span className={cn('min-w-0 truncate', selected && 'font-medium')}>
                          {tag.name}
                        </span>
                      </button>
                    )
                  })}
                </div>
                <div className='flex min-h-[44px] flex-shrink-0 items-center justify-between gap-3 border-t border-border pl-3.5 pr-1.5 text-xs text-muted-foreground'>
                  <span>Matches every tag you pick</span>
                  {value.length > 0 && (
                    <button
                      type='button'
                      onClick={() => {
                        onChange([])
                        close(true)
                      }}
                      className='h-9 rounded-md px-2 text-sm font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
                    >
                      Clear
                    </button>
                  )}
                </div>
              </>
            )}
        </div>,
        document.body,
      )}
    </>
  )
}
