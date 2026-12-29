/**
 * Fired on `window` after any mutation that can change room membership or the
 * per-room title counts shown in RoomSelector (add/remove title, edit rooms,
 * mark watched/unwatched, delete, rate). RoomSelector refetches on it.
 */
export const ROOMS_CHANGED_EVENT = 'looksee:rooms-changed'

export function notifyRoomsChanged() {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(ROOMS_CHANGED_EVENT))
}

/** Shown wherever a room gets its name, to catch rooms about to be used as lists. */
export const ROOM_OR_TAG_HINT =
  'Rooms are for watching with other people. Sorting titles for yourself? Tag them instead.'

export function formatTitleCount(count: number): string {
  return `${count} ${count === 1 ? 'title' : 'titles'}`
}

/**
 * True for the `?roomId=` values that stand for a view rather than a room the
 * viewer belongs to: All Rooms, No rooms yet, Watched, and a missing id (Just My
 * Stuff). None of them can be named, have members fetched, or be added to.
 */
export function isVirtualRoomId(roomId: string | null | undefined): boolean {
  return !roomId || roomId === 'all-rooms' || roomId === 'no-rooms' || roomId === 'watched'
}

/**
 * Who may remove a title from a room (shared by DELETE /api/media/[id],
 * PATCH /api/media/[id]/rooms, DELETE /api/rooms/[roomId]/media/[id] and the
 * Browse UI, so the buttons offered match what the server allows): the title's
 * creator may remove it from any room they belong to; any other member may
 * remove it only from a room where they added it (MediaItemRoom.addedByUserId)
 * or which they own. Hard deletion of the global MediaItem is a separate,
 * stricter rule owned by DELETE /api/media/[id].
 */
export function userMayRemoveFromRoom(input: {
  userId: string
  isCreator: boolean
  addedByUserId: string
  ownedRoomIds: ReadonlySet<string>
  roomId: string
}): boolean {
  if (input.isCreator) return true
  if (input.addedByUserId === input.userId) return true
  return input.ownedRoomIds.has(input.roomId)
}
