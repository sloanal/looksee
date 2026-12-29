'use client'

import { FormEvent, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Modal, ModalBody, ModalFooter, ModalHeader, useModal } from '@/components/ui/modal'
import { Notice } from '@/components/ui/notice'
import { useTags } from '@/components/useTags'
import { formatTitleCount, notifyRoomsChanged } from '@/lib/rooms'
import { notifyTagsChanged, TAG_NAME_MAX_LENGTH, tagNameKey, TitleTag } from '@/lib/tags'

export interface RoomToTagRoom {
  id: string
  name: string
  memberCount: number
  mediaItemCount: number
}

interface RoomToTagModalProps {
  room: RoomToTagRoom | null
  onClose: () => void
  onDone: (tag: TitleTag) => void
}

/**
 * Turns a room only you are in into a tag, or copies a shared room's titles to
 * one. A shared room is never changed: it belongs to everyone in it.
 */
export function RoomToTagModal({ room, onClose, onDone }: RoomToTagModalProps) {
  return (
    <Modal isOpen={room !== null} onClose={onClose} aria-label='Room to tag'>
      {room && <RoomToTagForm key={room.id} room={room} onDone={onDone} />}
    </Modal>
  )
}

function RoomToTagForm({ room, onDone }: { room: RoomToTagRoom; onDone: (tag: TitleTag) => void }) {
  const { handleClose } = useModal()
  const { tags } = useTags()
  const [name, setName] = useState(room.name)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const deleteRoom = room.memberCount <= 1
  const existing = tags.find((tag) => tagNameKey(tag.name) === tagNameKey(name))

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const res = await fetch(`/api/rooms/${room.id}/tag`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, deleteRoom }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || 'Failed to create the tag')
        // Someone may have joined since this opened; pick up the new count.
        if (res.status === 409) notifyRoomsChanged()
        return
      }
      onDone(data.tag)
      notifyTagsChanged()
      if (deleteRoom) notifyRoomsChanged()
      handleClose()
    } catch (err) {
      console.error('Failed to turn room into a tag:', err)
      setError('Something went wrong. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className='flex min-h-0 flex-col'>
      <ModalHeader
        title={deleteRoom ? `Turn ${room.name} into a tag` : `Copy ${room.name} to a tag`}
        description={deleteRoom
          ? 'Rooms are for watching with other people. Tags are for sorting your own titles.'
          : 'A tag is just for you. The room stays the same for everyone in it.'}
      />
      <ModalBody className='space-y-4'>
        {error && <Notice variant='error'>{error}</Notice>}
        <Field
          label='Tag name'
          htmlFor='room-tag-name'
          help={existing
            ? `You already have this tag. The room's titles will be added to it.`
            : undefined}
        >
          <Input
            id='room-tag-name'
            type='text'
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={TAG_NAME_MAX_LENGTH}
            autoComplete='off'
            disabled={saving}
          />
        </Field>
        <p className='text-sm text-muted-foreground'>
          {deleteRoom
            ? `This tags ${
              formatTitleCount(room.mediaItemCount)
            } and deletes the room, so its invite code stops working. Your titles and ratings stay in your library. You can't undo this.`
            : `This tags the ${
              formatTitleCount(room.mediaItemCount)
            } in the room now. Titles added to it later won't be tagged.`}
        </p>
      </ModalBody>
      <ModalFooter>
        <Button
          type='button'
          onClick={handleClose}
          variant='outline'
          className='flex-1'
          disabled={saving}
        >
          Cancel
        </Button>
        <Button type='submit' disabled={saving || name.trim() === ''} className='flex-1'>
          {saving ? 'Tagging...' : deleteRoom ? 'Turn into a tag' : 'Copy to a tag'}
        </Button>
      </ModalFooter>
    </form>
  )
}
