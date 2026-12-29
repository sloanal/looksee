import { Tag } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { TitleTag } from '@/lib/tags'
import { cn } from '@/lib/utils'

interface TagBadgesProps {
  tags: TitleTag[] | null | undefined
  size?: 'sm' | 'md'
  className?: string
}

/** The viewer's own tags on a title. The icon sets them apart from genre badges. */
export function TagBadges({ tags, size = 'sm', className }: TagBadgesProps) {
  if (!tags || tags.length === 0) return null

  return (
    <ul className={cn('flex flex-wrap gap-1', className)} aria-label='Your tags'>
      {tags.map((tag) => (
        <li key={tag.id} className='flex min-w-0 max-w-full'>
          <Badge variant='primary' size={size} className='min-w-0'>
            <Tag className='h-3 w-3 flex-shrink-0' aria-hidden />
            <span className='truncate leading-normal'>{tag.name}</span>
          </Badge>
        </li>
      ))}
    </ul>
  )
}
