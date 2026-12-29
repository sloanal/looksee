import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { TagSummary } from '@/lib/tags'

// GET /api/tags - The viewer's own tags, with how many titles carry each
export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const rows = await prisma.tag.findMany({
    where: { userId: session.user.id },
    select: { id: true, name: true, _count: { select: { items: true } } },
  })

  const tags: TagSummary[] = rows
    .map((row) => ({ id: row.id, name: row.name, count: row._count.items }))
    .sort((a, b) => a.name.localeCompare(b.name))

  return NextResponse.json({ tags })
}
