'use client'

import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Modal, ModalBody, ModalFooter, ModalHeader, useModal } from '@/components/ui/modal'
import { Skeleton } from '@/components/ui/skeleton'
import { userMayRemoveFromRoom } from '@/lib/rooms'
import { clientSubmissionContext } from '@/lib/submission-context'
import { cn } from '@/lib/utils'

interface Room {
  id: string
  name: string
  role: string
}

const PERSONAL_ROOM_NAME = 'my stuff'

interface MediaItemRoom {
  id: string
  name: string
  addedByUserId: string
  addedByName: string
}

interface EditRoomsModalProps {
  mediaItemId: string
  /** The title's creator, who may take it out of any room they belong to. */
  createdByUserId?: string
  currentRooms: MediaItemRoom[]
  onClose: () => void
  onSave: () => void
}

export function EditRoomsModal(props: EditRoomsModalProps) {
  return (
    <Modal isOpen onClose={props.onClose} aria-label='Edit rooms'>
      <EditRoomsBody {...props} />
    </Modal>
  )
}

function EditRoomsBody(
  { mediaItemId, createdByUserId, currentRooms, onSave }: EditRoomsModalProps,
) {
  const { data: session } = useSession()
  const { handleClose } = useModal()
  const [allRooms, setAllRooms] = useState<Room[]>([])
  // A room-focused card only lists that one room, so the fetched list replaces this.
  const [itemRooms, setItemRooms] = useState<MediaItemRoom[]>(currentRooms)
  const [selectedRoomIds, setSelectedRoomIds] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Load all rooms the user is a member of
    const loadRooms = async () => {
      try {
        const [allRoomsRes, itemRoomsRes] = await Promise.all([
          fetch('/api/rooms'),
          fetch(`/api/media/${mediaItemId}/rooms`),
        ])
        if (allRoomsRes.ok) {
          const data = await allRoomsRes.json()
          const filteredRooms = (data.rooms || []).filter(
            (room: Room) => room.name.trim().toLowerCase() !== PERSONAL_ROOM_NAME,
          )
          setAllRooms(filteredRooms)
          if (itemRoomsRes.ok) {
            const itemRoomsData = await itemRoomsRes.json()
            const fetchedRooms: MediaItemRoom[] = itemRoomsData.rooms || []
            setItemRooms(fetchedRooms)
            setSelectedRoomIds(fetchedRooms.map((room) => room.id))
          } else {
            setSelectedRoomIds(currentRooms.map((r) => r.id))
          }
        }
      } catch (err) {
        console.error('Failed to load rooms:', err)
      } finally {
        setLoading(false)
      }
    }

    loadRooms()
  }, [currentRooms, mediaItemId])

  const viewerId = session?.user?.id
  const ownedRoomIds = new Set(allRooms.filter((r) => r.role === 'owner').map((r) => r.id))

  const handleToggleRoom = (roomId: string) => {
    setSelectedRoomIds((prev) =>
      prev.includes(roomId) ? prev.filter((id) => id !== roomId) : [...prev, roomId]
    )
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      const res = await fetch(`/api/media/${mediaItemId}/rooms`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomIds: selectedRoomIds, ...clientSubmissionContext() }),
      })

      if (!res.ok) {
        const error = await res.json()
        alert(error.error || 'Failed to update rooms')
        return
      }

      handleClose()
      onSave()
    } catch (err) {
      console.error('Failed to save rooms:', err)
      alert('Failed to update rooms')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <ModalHeader
        title='Edit rooms'
        description='Choose which rooms this title belongs to. You can take it out of rooms you own or added it to.'
      />
      <ModalBody>
        {loading
          ? (
            <div className='space-y-2 py-1' role='status' aria-live='polite'>
              {[0, 1, 2].map((i) => <Skeleton key={i} className='h-14 w-full rounded-lg' />)}
              <span className='sr-only'>Loading rooms</span>
            </div>
          )
          : (
            <div className='space-y-2'>
              {allRooms.map((room) => {
                const isSelected = selectedRoomIds.includes(room.id)
                const currentRoom = itemRooms.find((r) => r.id === room.id)
                const canRemove = !currentRoom ||
                  (Boolean(viewerId) && userMayRemoveFromRoom({
                    userId: viewerId!,
                    isCreator: createdByUserId === viewerId,
                    addedByUserId: currentRoom.addedByUserId,
                    ownedRoomIds,
                    roomId: room.id,
                  }))
                const locked = !canRemove && isSelected

                return (
                  <label
                    key={room.id}
                    className={cn(
                      'flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition-colors',
                      isSelected
                        ? 'border-primary bg-primary/5'
                        : 'border-border bg-background hover:bg-accent',
                      locked && 'cursor-not-allowed opacity-70',
                    )}
                  >
                    <input
                      type='checkbox'
                      checked={isSelected}
                      onChange={() => handleToggleRoom(room.id)}
                      disabled={locked}
                      className='sr-only'
                    />
                    <span
                      aria-hidden
                      className={cn(
                        'flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-md border transition-colors',
                        isSelected
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-input bg-background',
                      )}
                    >
                      {isSelected && <Check className='h-3.5 w-3.5' strokeWidth={3} />}
                    </span>
                    <div className='min-w-0 flex-1'>
                      <span className='block truncate font-medium text-foreground'>
                        {room.name}
                      </span>
                      {currentRoom && (
                        <p className='text-xs text-muted-foreground'>
                          Added by {currentRoom.addedByName}
                        </p>
                      )}
                    </div>
                  </label>
                )
              })}
            </div>
          )}
      </ModalBody>
      <ModalFooter>
        <Button onClick={handleClose} variant='outline' className='flex-1'>
          Cancel
        </Button>
        <Button onClick={handleSave} disabled={saving || loading} className='flex-1'>
          {saving ? 'Saving...' : 'Save'}
        </Button>
      </ModalFooter>
    </>
  )
}
