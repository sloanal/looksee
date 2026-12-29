'use client'

import { useEffect, useState } from 'react'
import { TAGS_CHANGED_EVENT, TagSummary } from '@/lib/tags'

// One `/api/tags` result shared by every tag picker and filter on the page, the
// same way useRooms shares rooms.
let snapshot: TagSummary[] = []
let latestRequest = 0
const listeners = new Set<(next: TagSummary[]) => void>()

function publish(next: TagSummary[]) {
  snapshot = next
  listeners.forEach((listener) => listener(next))
}

async function refetchTags() {
  const request = ++latestRequest
  try {
    const res = await fetch('/api/tags')
    if (!res.ok) return
    const data = await res.json()
    // Skip it when a newer request went out after a change this one may have missed.
    if (request === latestRequest && Array.isArray(data.tags)) publish(data.tags)
  } catch (err) {
    console.error('Failed to load tags:', err)
  }
}

let globalListenersAttached = false
function attachGlobalListeners() {
  if (globalListenersAttached || typeof window === 'undefined') return
  globalListenersAttached = true
  const refetch = () => {
    if (listeners.size > 0) refetchTags()
  }
  window.addEventListener(TAGS_CHANGED_EVENT, refetch)
  window.addEventListener('focus', refetch)
}

/** The signed-in user's own tags, sorted by name. */
export function useTags(): { tags: TagSummary[] } {
  const [tags, setTags] = useState(snapshot)

  useEffect(() => {
    attachGlobalListeners()
    listeners.add(setTags)
    setTags(snapshot)
    refetchTags()
    return () => {
      listeners.delete(setTags)
    }
  }, [])

  return { tags }
}
