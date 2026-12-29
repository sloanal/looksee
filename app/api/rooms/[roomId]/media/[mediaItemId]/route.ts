import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { userMayRemoveFromRoom } from '@/lib/rooms'

// DELETE /api/rooms/[roomId]/media/[mediaItemId] - Take a title out of one room
//
// Only the MediaItemRoom join goes. The title itself, its other rooms, and
// everyone's ratings are left alone (DELETE /api/media/[id] is the one that
// removes a title everywhere).
export async function DELETE(
  _request: NextRequest,
  { params }: { params: { roomId: string; mediaItemId: string } },
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const userId = session.user.id
    const { roomId, mediaItemId } = params

    const membership = await prisma.roomMembership.findUnique({
      where: { userId_roomId: { userId, roomId } },
      select: { role: true },
    })
    if (!membership) {
      return NextResponse.json({ error: 'Not a member of this room' }, { status: 403 })
    }

    const join = await prisma.mediaItemRoom.findUnique({
      where: { mediaItemId_roomId: { mediaItemId, roomId } },
      select: { addedByUserId: true, mediaItem: { select: { createdByUserId: true } } },
    })
    if (!join) {
      return NextResponse.json({ error: 'This title is not in this room' }, { status: 404 })
    }

    const mayRemove = userMayRemoveFromRoom({
      userId,
      isCreator: join.mediaItem.createdByUserId === userId,
      addedByUserId: join.addedByUserId,
      ownedRoomIds: new Set(membership.role === 'owner' ? [roomId] : []),
      roomId,
    })
    if (!mayRemove) {
      return NextResponse.json(
        { error: 'You can only remove titles you added to a room or from rooms you own' },
        { status: 403 },
      )
    }

    await prisma.mediaItemRoom.deleteMany({ where: { mediaItemId, roomId } })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('Error removing title from room:', error)
    return NextResponse.json(
      { error: error.message || 'Failed to remove title from room' },
      { status: 500 },
    )
  }
}
