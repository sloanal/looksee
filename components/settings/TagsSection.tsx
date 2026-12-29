'use client'

import { FormEvent, useState } from 'react'
import { ArrowRight, Pencil, Tag, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Modal, ModalBody, ModalFooter, ModalHeader, useModal } from '@/components/ui/modal'
import { ConfirmModal } from '@/components/settings/ConfirmModal'
import { SettingsCard } from '@/components/settings/SettingsCard'
import { formatTitleCount } from '@/lib/rooms'
import { notifyTagsChanged, TAG_NAME_MAX_LENGTH, TagSummary } from '@/lib/tags'

interface TagsSectionProps {
  tags: TagSummary[]
  onOpen: (tag: TagSummary) => void
}

export function TagsSection({ tags, onOpen }: TagsSectionProps) {
  const [renaming, setRenaming] = useState<TagSummary | null>(null)
  const [deleting, setDeleting] = useState<TagSummary | null>(null)

  const deleteTag = async (tag: TagSummary): Promise<string | void> => {
    const res = await fetch(`/api/tags/${tag.id}`, { method: 'DELETE' })
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      return data.error || 'Failed to delete tag'
    }
    notifyTagsChanged()
  }

  if (tags.length === 0) {
    return (
      <SettingsCard>
        <EmptyState
          icon={Tag}
          title='No tags yet'
          description='Tags are your own labels for finding titles later, like "comfort watch" or "with mom". Only you see them. Add one from any title in Browse, or while adding a title.'
        />
      </SettingsCard>
    )
  }

  return (
    <>
      <p className='mb-4 text-sm text-muted-foreground'>
        Your own labels, across every room. Only you see them.
      </p>
      <SettingsCard className='p-0'>
        <ul className='divide-y divide-border'>
          {tags.map((tag) => (
            <li key={tag.id} className='flex items-center gap-1 py-1 pl-1 pr-2'>
              <button
                type='button'
                onClick={() => onOpen(tag)}
                className='group flex min-h-[48px] min-w-0 flex-1 items-center gap-2.5 rounded-lg px-3 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
              >
                <Tag className='h-4 w-4 flex-shrink-0 text-muted-foreground' aria-hidden />
                <span className='min-w-0'>
                  <span className='block truncate text-sm font-medium text-foreground'>
                    {tag.name}
                  </span>
                  <span className='block text-xs tabular-nums text-muted-foreground'>
                    {formatTitleCount(tag.count)}
                  </span>
                </span>
                <ArrowRight
                  className='ml-auto h-4 w-4 flex-shrink-0 text-muted-foreground'
                  aria-hidden
                />
              </button>
              <Button
                type='button'
                variant='ghost'
                size='icon'
                onClick={() => setRenaming(tag)}
                aria-label={`Rename ${tag.name}`}
              >
                <Pencil className='h-4 w-4' />
              </Button>
              <Button
                type='button'
                variant='ghost'
                size='icon'
                onClick={() => setDeleting(tag)}
                aria-label={`Delete ${tag.name}`}
                className='text-destructive hover:text-destructive'
              >
                <Trash2 className='h-4 w-4' />
              </Button>
            </li>
          ))}
        </ul>
      </SettingsCard>

      <Modal isOpen={renaming !== null} onClose={() => setRenaming(null)} aria-label='Rename tag'>
        {renaming && <RenameTagForm key={renaming.id} tag={renaming} />}
      </Modal>

      <ConfirmModal
        open={deleting !== null}
        title={`Delete ${deleting?.name}?`}
        description={
          <p>
            This takes the tag off {formatTitleCount(deleting?.count ?? 0)}. The titles and your
            ratings stay in your library.
          </p>
        }
        confirmLabel='Delete tag'
        busyLabel='Deleting…'
        destructive
        onConfirm={() => (deleting ? deleteTag(deleting) : undefined)}
        onClose={() => setDeleting(null)}
      />
    </>
  )
}

function RenameTagForm({ tag }: { tag: TagSummary }) {
  const { handleClose } = useModal()
  const [name, setName] = useState(tag.name)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const res = await fetch(`/api/tags/${tag.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setError(data.error || 'Failed to rename tag')
        return
      }
      notifyTagsChanged()
      handleClose()
    } catch (err) {
      console.error('Failed to rename tag:', err)
      setError('Something went wrong. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className='flex min-h-0 flex-col'>
      <ModalHeader title='Rename tag' />
      <ModalBody>
        <Field label='Tag name' htmlFor='rename-tag' error={error || undefined}>
          <Input
            id='rename-tag'
            type='text'
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={TAG_NAME_MAX_LENGTH}
            autoComplete='off'
            autoFocus
            disabled={saving}
          />
        </Field>
      </ModalBody>
      <ModalFooter>
        <Button type='button' onClick={handleClose} variant='outline' className='flex-1'>
          Cancel
        </Button>
        <Button type='submit' disabled={saving || name.trim() === ''} className='flex-1'>
          {saving ? 'Saving...' : 'Save'}
        </Button>
      </ModalFooter>
    </form>
  )
}
