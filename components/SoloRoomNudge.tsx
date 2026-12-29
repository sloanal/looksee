'use client'

import { useEffect, useState } from 'react'
import { Tag, UserPlus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'

interface SoloRoomNudgeProps {
  roomId: string
  onInvite: () => void
  onTurnIntoTag: () => void
  className?: string
}

const dismissedKey = (roomId: string) => `looksee:solo-room-nudge-dismissed:${roomId}`

/** Shown in a room with nobody else in it: bring people in, or make it a tag. */
export function SoloRoomNudge({ roomId, onInvite, onTurnIntoTag, className }: SoloRoomNudgeProps) {
  // Hidden until storage has been read, so a dismissed nudge never flashes.
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    try {
      setVisible(localStorage.getItem(dismissedKey(roomId)) === null)
    } catch {
      setVisible(true)
    }
  }, [roomId])

  const dismiss = () => {
    setVisible(false)
    try {
      localStorage.setItem(dismissedKey(roomId), '1')
    } catch {
      // Storage is off; the nudge comes back next time.
    }
  }

  if (!visible) return null

  return (
    <Card as='section' aria-label='Only you are in this room' className={cn('relative', className)}>
      <p className='pr-8 text-sm font-medium text-foreground'>It&apos;s just you in here.</p>
      <p className='mt-0.5 pr-8 text-sm text-muted-foreground'>
        Rooms are for watching with other people. If this is a list for yourself, make it a tag.
      </p>
      <div className='mt-3 flex flex-wrap gap-2'>
        <Button type='button' size='sm' onClick={onInvite}>
          <UserPlus className='h-4 w-4' />
          Invite someone
        </Button>
        <Button type='button' size='sm' variant='outline' onClick={onTurnIntoTag}>
          <Tag className='h-4 w-4' />
          Turn into a tag
        </Button>
      </div>
      <button
        type='button'
        onClick={dismiss}
        aria-label='Dismiss'
        className='absolute right-1 top-1 flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
      >
        <X className='h-4 w-4' aria-hidden />
      </button>
    </Card>
  )
}
