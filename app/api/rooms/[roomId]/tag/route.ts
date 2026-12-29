import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { ensureTags } from '@/lib/tag-store'
import { validateTagName } from '@/lib/tags'

// POST /api/rooms/[roomId]/tag - Put one of the viewer's tags on every title in a room.
//   { name, deleteRoom: false } copies the room to a tag and leaves the room alone.
//   { name, deleteRoom: true } turns the room into the tag: the room is deleted, which
//   is only allowed while the viewer is the only person in it.
// An existing tag with the same name is added to. Watched titles come along, and the
// tag keeps titles the viewer never rated in their library once the room is gone (see
// personalCatalogClauses).
export async function POST(
  request: NextRequest,
  { params }: { params: { roomId: string } },
) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const userId = session.user.id
  const { roomId } = params

  const body = await request.json().catch(() => null)
  const validated = validateTagName(body?.name)
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 })
  }
  const deleteRoom = body?.deleteRoom === true

  const outcome = await prisma.$transaction(async (tx) => {
    // Joining a room or adding a title to it takes a key-share lock on the room
    // row, so holding it for update means nobody can slip in before the delete.
    if (deleteRoom) {
      await tx.$queryRaw`SELECT "id" FROM "Room" WHERE "id" = ${roomId} FOR UPDATE`
    }

    const members = await tx.roomMembership.findMany({
      where: { roomId },
      select: { userId: true },
    })
    if (!members.some((member) => member.userId === userId)) {
      return { status: 403, error: 'Not a member of this room' }
    }
    if (deleteRoom && members.length > 1) {
      return {
        status: 409,
        error: 'Other people are in this room, so it can only be copied to a tag.',
      }
    }

    const joins = await tx.mediaItemRoom.findMany({
      where: { roomId },
      select: { mediaItemId: true },
    })
    const [tag] = await ensureTags(tx, userId, [validated.name])
    await tx.mediaItemTag.createMany({
      data: joins.map(({ mediaItemId }) => ({ tagId: tag.id, mediaItemId })),
      skipDuplicates: true,
    })
    if (deleteRoom) await tx.room.delete({ where: { id: roomId } })

    return { tag, titleCount: joins.length }
  })

  if ('error' in outcome) {
    return NextResponse.json({ error: outcome.error }, { status: outcome.status })
  }
  return NextResponse.json(outcome)
}
