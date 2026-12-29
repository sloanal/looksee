/** Tag rules shared by the server and the browser. Database access lives in lib/tag-store.ts. */

/** Matches ROOM_NAME_MAX_LENGTH so any room name can become a tag as it is. */
export const TAG_NAME_MAX_LENGTH = 60

/** A sanity cap per title, far past what anyone would tag by hand. */
export const TAGS_PER_TITLE_LIMIT = 50

export interface TitleTag {
  id: string
  name: string
}

export interface TagSummary extends TitleTag {
  /** Titles carrying the tag, watched ones included. */
  count: number
}

export function cleanTagName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim()
}

/** "Comfort Watch" and "comfort  watch" are the same tag. */
export function tagNameKey(name: string): string {
  return cleanTagName(name).normalize('NFC').toLowerCase()
}

export type TagNameValidation = { ok: true; name: string } | { ok: false; error: string }

export function validateTagName(raw: unknown): TagNameValidation {
  const name = typeof raw === 'string' ? cleanTagName(raw) : ''
  if (!name) return { ok: false, error: 'Tag name is required' }
  if (name.length > TAG_NAME_MAX_LENGTH) {
    return { ok: false, error: `Tag name must be ${TAG_NAME_MAX_LENGTH} characters or fewer` }
  }
  return { ok: true, name }
}

/** Drops repeats of the same tag, keeping the first spelling. */
export function dedupeTagNames(names: string[]): string[] {
  const seen = new Set<string>()
  return names.filter((name) => {
    const key = tagNameKey(name)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export type TagNamesValidation = { ok: true; names: string[] } | { ok: false; error: string }

/** Reads a `tags` request field: an array of names. Missing means none. */
export function parseTagNames(raw: unknown): TagNamesValidation {
  if (raw === undefined || raw === null) return { ok: true, names: [] }
  if (!Array.isArray(raw)) return { ok: false, error: 'tags must be an array of names' }

  const names: string[] = []
  for (let i = 0; i < raw.length; i++) {
    const validated = validateTagName(raw[i])
    if (!validated.ok) return validated
    names.push(validated.name)
  }
  const unique = dedupeTagNames(names)
  if (unique.length > TAGS_PER_TITLE_LIMIT) {
    return { ok: false, error: `A title can have up to ${TAGS_PER_TITLE_LIMIT} tags` }
  }
  return { ok: true, names: unique }
}

/** Fired on `window` after tags are created, renamed, deleted or moved between titles. */
export const TAGS_CHANGED_EVENT = 'looksee:tags-changed'

export function notifyTagsChanged() {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(TAGS_CHANGED_EVENT))
}

/** Browse showing everything the viewer has under one tag. */
export function browseTagHref(tagId: string): string {
  return `/browse?roomId=all-rooms&tag=${encodeURIComponent(tagId)}`
}
