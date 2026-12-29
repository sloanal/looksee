import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { replaceTitleTags } from '@/lib/tag-store'
import { parseTagNames } from '@/lib/tags'
import { userCanAccessMediaItem } from '@/lib/visibility'

// PUT /api/media/[mediaItemId]/tags - Set the viewer's own tags on a title by name.
// Unknown names become new tags; tags left out are taken off the title.
export async function PUT(
  request: NextRequest,
  { params }: { params: { mediaItemId: string } },
) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await request.json().catch(() => null)
  if (!Array.isArray(body?.tags)) {
    return NextResponse.json({ error: 'tags must be an array of names' }, { status: 400 })
  }
  const parsed = parseTagNames(body.tags)
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 })
  }

  if (!(await userCanAccessMediaItem(session.user.id, params.mediaItemId))) {
    return NextResponse.json({ error: 'Media item not found' }, { status: 404 })
  }

  const tags = await replaceTitleTags(session.user.id, params.mediaItemId, parsed.names)
  return NextResponse.json({ tags })
}
