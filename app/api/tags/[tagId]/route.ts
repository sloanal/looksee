import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { Prisma } from '@prisma/client'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { keepInLibrary } from '@/lib/tag-store'
import { tagNameKey, validateTagName } from '@/lib/tags'

// PATCH /api/tags/[tagId] - Rename one of the viewer's tags
export async function PATCH(
  request: NextRequest,
  { params }: { params: { tagId: string } },
) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await request.json().catch(() => null)
  const validated = validateTagName(body?.name)
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 })
  }
  const { name } = validated

  try {
    const updated = await prisma.tag.updateMany({
      where: { id: params.tagId, userId: session.user.id },
      data: { name, nameKey: tagNameKey(name) },
    })
    if (updated.count === 0) {
      return NextResponse.json({ error: 'Tag not found' }, { status: 404 })
    }
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return NextResponse.json(
        { error: `You already have a tag called "${name}"` },
        { status: 409 },
      )
    }
    throw error
  }

  return NextResponse.json({ tag: { id: params.tagId, name } })
}

// DELETE /api/tags/[tagId] - Delete a tag. Its titles stay in the viewer's library.
export async function DELETE(
  _request: NextRequest,
  { params }: { params: { tagId: string } },
) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const userId = session.user.id

  const deleted = await prisma.$transaction(async (tx) => {
    const tag = await tx.tag.findFirst({
      where: { id: params.tagId, userId },
      select: { id: true, items: { select: { mediaItemId: true } } },
    })
    if (!tag) return false
    await tx.tag.delete({ where: { id: tag.id } })
    await keepInLibrary(tx, userId, tag.items.map((item) => item.mediaItemId))
    return true
  })

  if (!deleted) {
    return NextResponse.json({ error: 'Tag not found' }, { status: 404 })
  }
  return NextResponse.json({ success: true })
}
