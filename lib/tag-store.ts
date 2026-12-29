import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { tagNameKey, TitleTag } from '@/lib/tags'

type Db = Prisma.TransactionClient | typeof prisma

/**
 * Prisma `include` for one viewer's tags on a title. Tags are private, so every
 * read of them goes through a filter on their owner.
 */
export function viewerTagsInclude(userId: string) {
  return {
    where: { tag: { userId } },
    select: { tag: { select: { id: true, name: true } } },
  }
}

export function serializeTags(rows: { tag: TitleTag }[]): TitleTag[] {
  return rows
    .map(({ tag }) => ({ id: tag.id, name: tag.name }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

/** Reads tag ids from a comma-separated query param or a JSON array. */
export function parseTagIds(raw: unknown): string[] {
  const values = typeof raw === 'string' ? raw.split(',') : Array.isArray(raw) ? raw : []
  return Array.from(
    new Set(values.filter((id): id is string => typeof id === 'string' && id.trim() !== '')),
  )
}

/** Prisma clauses for titles carrying every one of these tags; other people's never match. */
export function taggedWithAll(userId: string, tagIds: string[]) {
  return tagIds.map((tagId) => ({ tags: { some: { tagId, tag: { userId } } } }))
}

/** The user's tags with these names, creating the ones that don't exist yet. */
export async function ensureTags(db: Db, userId: string, names: string[]): Promise<TitleTag[]> {
  if (names.length === 0) return []
  await db.tag.createMany({
    data: names.map((name) => ({ userId, name, nameKey: tagNameKey(name) })),
    skipDuplicates: true,
  })
  return db.tag.findMany({
    where: { userId, nameKey: { in: names.map(tagNameKey) } },
    select: { id: true, name: true },
  })
}

/** Adds tags to a title, keeping any it already has. */
export async function addTagsToTitle(userId: string, mediaItemId: string, names: string[]) {
  if (names.length === 0) return
  await prisma.$transaction(async (tx) => {
    const tags = await ensureTags(tx, userId, names)
    await tx.mediaItemTag.createMany({
      data: tags.map((tag) => ({ tagId: tag.id, mediaItemId })),
      skipDuplicates: true,
    })
  })
}

/** Makes these the title's only tags for this user. */
export async function replaceTitleTags(
  userId: string,
  mediaItemId: string,
  names: string[],
): Promise<TitleTag[]> {
  return prisma.$transaction(async (tx) => {
    const tags = await ensureTags(tx, userId, names)
    const removed = await tx.mediaItemTag.deleteMany({
      where: { mediaItemId, tag: { userId }, tagId: { notIn: tags.map((tag) => tag.id) } },
    })
    await tx.mediaItemTag.createMany({
      data: tags.map((tag) => ({ tagId: tag.id, mediaItemId })),
      skipDuplicates: true,
    })
    if (removed.count > 0) await keepInLibrary(tx, userId, [mediaItemId])
    return serializeTags(tags.map((tag) => ({ tag })))
  })
}

/**
 * Call after removing tags. A tag can be all that holds a title in someone's
 * library (an unrated title from a room they turned into a tag, say), and
 * untagging must not make it disappear. Those titles get the same unrated
 * placeholder preference that favoriting creates; everything else is untouched.
 */
export async function keepInLibrary(db: Db, userId: string, mediaItemIds: string[]) {
  if (mediaItemIds.length === 0) return
  const orphaned = await db.mediaItem.findMany({
    where: {
      id: { in: mediaItemIds },
      preferences: { none: { userId } },
      tags: { none: { tag: { userId } } },
      AND: [
        { mediaItemRooms: { none: { room: { memberships: { some: { userId } } } } } },
        { NOT: { createdByUserId: userId, mediaItemRooms: { none: {} } } },
      ],
    },
    select: { id: true },
  })
  if (orphaned.length === 0) return
  await db.userMediaPreference.createMany({
    data: orphaned.map(({ id }) => ({
      userId,
      mediaItemId: id,
      status: 'HAVE_NOT_SEEN',
      excitement: 3,
    })),
    skipDuplicates: true,
  })
}
