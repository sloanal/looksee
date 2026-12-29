import { normalizeSearchText } from '@/lib/search-normalize'

/** Genre filtering and sorting shared by the Browse list routes and the Browse controls. */

export const BROWSE_SORTS = [
  { value: 'recent', label: 'Recently added' },
  { value: 'title', label: 'Title A-Z' },
  { value: 'myExcitement', label: 'Most excited' },
  { value: 'newest', label: 'Newest release' },
  { value: 'oldest', label: 'Oldest release' },
  { value: 'shortest', label: 'Shortest' },
  { value: 'longest', label: 'Longest' },
  { value: 'topRated', label: 'Highest rated' },
] as const

type SortableItem = {
  title: string
  releaseDate: string | null
  runtimeMinutes: number | null
  rating: number | null
  preferenceCount: number
  myPreference: { excitement: number; ratedAt: string | null } | null
}

/** Genres are stored as a JSON array in a string column. */
export function parseGenres(raw: string | null): string[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((g): g is string => typeof g === 'string') : []
  } catch {
    return []
  }
}

/** Every genre in the list once, ignoring case (manual titles have hand-typed genres). */
export function collectGenres(items: { genres: string[] }[]): string[] {
  const byKey = new Map<string, string>()
  items.forEach((item) => {
    item.genres.forEach((genre) => {
      const key = genre.toLowerCase()
      if (!byKey.has(key)) byKey.set(key, genre)
    })
  })
  return Array.from(byKey.values()).sort((a, b) => a.localeCompare(b))
}

/** Titles in any of a comma-separated list of genres; no genres means no filtering. */
export function filterByGenres<T extends { genres: string[] }>(
  items: T[],
  param: string | null,
): T[] {
  const wanted = (param ?? '').split(',').map((g) => g.trim().toLowerCase()).filter(Boolean)
  if (wanted.length === 0) return items
  return items.filter((item) => item.genres.some((g) => wanted.includes(g.toLowerCase())))
}

/** Compares two values in either direction, with titles missing the value always last. */
function compareKnown<V extends number | string>(
  a: V | null,
  b: V | null,
  direction: 1 | -1,
): number {
  if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1
  if (a === b) return 0
  return (a < b ? -1 : 1) * direction
}

/**
 * Sorts in place. Lists arrive newest-added first and the sort is stable, so
 * that order breaks ties. Unknown values keep it.
 */
export function sortBrowseItems<T extends SortableItem>(items: T[], sortBy: string | null): T[] {
  // A favorite-only placeholder carries a neutral excitement it was never given.
  const excitement = (item: T) =>
    item.myPreference?.ratedAt ? item.myPreference.excitement : null
  const runtime = (item: T) => item.runtimeMinutes || null
  const release = (item: T) => item.releaseDate || null

  switch (sortBy) {
    case 'title':
      return items.sort((a, b) =>
        normalizeSearchText(a.title).localeCompare(normalizeSearchText(b.title), undefined, {
          numeric: true,
        })
      )
    case 'myExcitement':
      return items.sort((a, b) => compareKnown(excitement(a), excitement(b), -1))
    case 'roomExcitement':
      return items.sort((a, b) => b.preferenceCount - a.preferenceCount)
    case 'newest':
      return items.sort((a, b) => compareKnown(release(a), release(b), -1))
    case 'oldest':
      return items.sort((a, b) => compareKnown(release(a), release(b), 1))
    case 'shortest':
      return items.sort((a, b) => compareKnown(runtime(a), runtime(b), 1))
    case 'longest':
      return items.sort((a, b) => compareKnown(runtime(a), runtime(b), -1))
    case 'topRated':
      return items.sort((a, b) => compareKnown(a.rating || null, b.rating || null, -1))
    default:
      return items
  }
}
