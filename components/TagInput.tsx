'use client'

import { KeyboardEvent } from 'react'
import { Plus, X } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { useTags } from '@/components/useTags'
import { foldSearchText } from '@/lib/search-normalize'
import { cleanTagName, dedupeTagNames, TAG_NAME_MAX_LENGTH, tagNameKey } from '@/lib/tags'

/** Tags picked so far plus whatever is still being typed. */
export interface TagDraft {
  names: string[]
  text: string
}

export const EMPTY_TAG_DRAFT: TagDraft = { names: [], text: '' }

/** The names to save. Typed text counts even if it was never confirmed with Enter. */
export function tagDraftNames(draft: TagDraft): string[] {
  const typed = cleanTagName(draft.text)
  return dedupeTagNames(typed ? [...draft.names, typed] : draft.names)
}

const SUGGESTION_LIMIT = 8

interface TagInputProps {
  id: string
  value: TagDraft
  onChange: (next: TagDraft) => void
  autoFocus?: boolean
}

/** Type a tag and press Enter or comma, or tap one you've used before. */
export function TagInput({ id, value, onChange, autoFocus }: TagInputProps) {
  const { tags } = useTags()
  const typed = cleanTagName(value.text)
  const typedKey = tagNameKey(typed)
  const pickedKeys = value.names.map(tagNameKey)

  const add = (name: string) => {
    if (!name) return
    // Reuse the spelling of a tag that already exists.
    const existing = tags.find((tag) => tagNameKey(tag.name) === tagNameKey(name))
    onChange({ names: dedupeTagNames([...value.names, existing?.name ?? name]), text: '' })
  }
  const remove = (name: string) =>
    onChange({ ...value, names: value.names.filter((other) => other !== name) })

  const query = foldSearchText(typed)
  const suggestions = tags
    .filter((tag) => !pickedKeys.includes(tagNameKey(tag.name)))
    .filter((tag) => foldSearchText(tag.name).includes(query))
    .slice(0, SUGGESTION_LIMIT)
  const isNew = typed !== '' && !pickedKeys.includes(typedKey) &&
    !tags.some((tag) => tagNameKey(tag.name) === typedKey)

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Enter') {
      // Never submit the surrounding form from here.
      event.preventDefault()
      add(typed)
    } else if (event.key === 'Backspace' && value.text === '' && value.names.length > 0) {
      remove(value.names[value.names.length - 1])
    }
  }

  // Android keyboards don't report a comma as a key press, so read it from the text.
  const handleText = (text: string) => {
    if (!text.includes(',')) {
      onChange({ ...value, text })
      return
    }
    const parts = text.split(',')
    const rest = parts.pop() ?? ''
    onChange({
      names: dedupeTagNames([...value.names, ...parts.map(cleanTagName).filter(Boolean)]),
      text: rest.trimStart(),
    })
  }

  return (
    <div className='space-y-2.5'>
      {value.names.length > 0 && (
        <ul className='flex flex-wrap gap-1.5' aria-label='Tags on this title'>
          {value.names.map((name) => (
            <li key={tagNameKey(name)} className='flex min-w-0 max-w-full'>
              <span className='inline-flex h-9 min-w-0 items-center rounded-full bg-primary/10 pl-3.5 text-sm font-medium text-primary'>
                <span className='truncate'>{name}</span>
                <button
                  type='button'
                  onClick={() => remove(name)}
                  aria-label={`Remove ${name}`}
                  className='flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
                >
                  <X className='h-3.5 w-3.5' aria-hidden />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      <Input
        id={id}
        type='text'
        value={value.text}
        onChange={(e) => handleText(e.target.value)}
        onKeyDown={handleKeyDown}
        maxLength={TAG_NAME_MAX_LENGTH}
        placeholder='Comfort watch, with mom...'
        autoComplete='off'
        enterKeyHint='done'
        autoFocus={autoFocus}
      />

      {(suggestions.length > 0 || isNew) && (
        <div className='flex flex-wrap gap-1.5' role='group' aria-label='Suggested tags'>
          {isNew && <SuggestionButton onClick={() => add(typed)}>Add “{typed}”</SuggestionButton>}
          {suggestions.map((tag) => (
            <SuggestionButton key={tag.id} onClick={() => add(tag.name)}>
              {tag.name}
            </SuggestionButton>
          ))}
        </div>
      )}
    </div>
  )
}

function SuggestionButton(
  { onClick, children }: { onClick: () => void; children: React.ReactNode },
) {
  return (
    <button
      type='button'
      // Keep the keyboard up so several tags can be added in a row.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className='inline-flex h-9 min-w-0 max-w-full items-center gap-1 rounded-full border border-dashed border-input px-3 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
    >
      <Plus className='h-3.5 w-3.5 flex-shrink-0' aria-hidden />
      <span className='truncate'>{children}</span>
    </button>
  )
}
