'use client'

import { useState } from 'react'
import { EditTagsModal } from '@/components/EditTagsModal'
import { FavoriteButton } from '@/components/FavoriteButton'
import { HouseholdUser } from '@/components/HouseholdExcitementRow'
import { TitleDetail, TitleDetailItem } from '@/components/TitleDetail'
import { Modal, ModalBody, ModalHeader } from '@/components/ui/modal'
import { TitleTag } from '@/lib/tags'

interface TitleDetailModalProps {
  item: TitleDetailItem
  viewer?: HouseholdUser | null
  onFavoriteChange?: (isFavorite: boolean) => void
  onTagsChange: (tags: TitleTag[]) => void
  onClose: () => void
}

/** The title overlay opened from a Browse or Watch card: title, heart, detail. */
export function TitleDetailModal({
  item,
  viewer,
  onFavoriteChange,
  onTagsChange,
  onClose,
}: TitleDetailModalProps) {
  const [editingTags, setEditingTags] = useState(false)

  return (
    <Modal isOpen onClose={onClose} size='xl' tall aria-label={item.title}>
      <ModalHeader
        title={item.title}
        action={
          <FavoriteButton
            mediaItemId={item.id}
            isFavorite={item.myPreference?.isFavorite === true}
            onChange={onFavoriteChange}
            size={22}
            className='-my-2'
          />
        }
      />
      <ModalBody className='pb-6'>
        <TitleDetail item={item} viewer={viewer} onEditTags={() => setEditingTags(true)} />
      </ModalBody>
      {editingTags && (
        <EditTagsModal
          item={item}
          onClose={() => setEditingTags(false)}
          onSaved={onTagsChange}
        />
      )}
    </Modal>
  )
}
