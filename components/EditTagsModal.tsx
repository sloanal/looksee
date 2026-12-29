'use client'

import { FormEvent, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Modal, ModalBody, ModalFooter, ModalHeader, useModal } from '@/components/ui/modal'
import { Notice } from '@/components/ui/notice'
import { TagDraft, tagDraftNames, TagInput } from '@/components/TagInput'
import { notifyTagsChanged, TitleTag } from '@/lib/tags'

interface EditTagsModalProps {
  item: { id: string; title: string; tags?: TitleTag[] | null }
  onClose: () => void
  onSaved: (tags: TitleTag[]) => void
}

/** Set your own tags on one title. */
export function EditTagsModal(props: EditTagsModalProps) {
  return (
    <Modal isOpen onClose={props.onClose} aria-label={`Tags for ${props.item.title}`}>
      <EditTagsForm {...props} />
    </Modal>
  )
}

function EditTagsForm({ item, onSaved }: EditTagsModalProps) {
  const { handleClose } = useModal()
  const [draft, setDraft] = useState<TagDraft>(() => ({
    names: (item.tags ?? []).map((tag) => tag.name),
    text: '',
  }))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const res = await fetch(`/api/media/${item.id}/tags`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tags: tagDraftNames(draft) }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || 'Failed to save tags')
        return
      }
      onSaved(data.tags)
      notifyTagsChanged()
      handleClose()
    } catch (err) {
      console.error('Failed to save tags:', err)
      setError('Something went wrong. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className='flex min-h-0 flex-col'>
      <ModalHeader
        title='Your tags'
        description={`Only you see these. Use them to find ${item.title} again in any room.`}
      />
      <ModalBody className='space-y-4'>
        {error && <Notice variant='error'>{error}</Notice>}
        <Field label='Tags' htmlFor='edit-tags'>
          <TagInput id='edit-tags' value={draft} onChange={setDraft} autoFocus />
        </Field>
      </ModalBody>
      <ModalFooter>
        <Button type='button' onClick={handleClose} variant='outline' className='flex-1'>
          Cancel
        </Button>
        <Button type='submit' disabled={saving} className='flex-1'>
          {saving ? 'Saving...' : 'Save'}
        </Button>
      </ModalFooter>
    </form>
  )
}
