import React from 'react'
import { cn } from '../../utils/cn'
import { Avatar } from '../ui/Avatar'
import { Presence as PresenceType } from '../../types/websocket'

interface PresenceAvatarsProps {
  presences: PresenceType[]
  currentUserId?: number
  maxVisible?: number
  size?: 'xs' | 'sm' | 'md'
  className?: string
}

const sizeMap = {
  xs: 16,
  sm: 20,
  md: 24,
}

export function PresenceAvatars({
  presences,
  currentUserId,
  maxVisible = 5,
  size = 'sm',
  className,
}: PresenceAvatarsProps) {
  const avatarSize = sizeMap[size]

  // Filter out current user and sort by last_seen (most recent first)
  const otherPresences = presences
    .filter((p) => p.user_id !== currentUserId && p.is_active)
    .sort((a, b) => {
      const timeA = a.last_seen ? new Date(a.last_seen).getTime() : 0
      const timeB = b.last_seen ? new Date(b.last_seen).getTime() : 0
      return timeB - timeA
    })

  const visiblePresences = otherPresences.slice(0, maxVisible)
  const remainingCount = otherPresences.length - maxVisible

  return (
    <div className={cn('flex -space-x-2', className)} aria-label="Active users">
      {visiblePresences.map((presence, index) => (
        <Avatar
          key={presence.user_id}
          name={presence.username}
          src={presence.avatar_url}
          size={size}
          className={cn(
            'border-2 border-white',
            index > 0 && '-ml-2',
            'transition-transform hover:scale-110 hover:z-10'
          )}
          alt={`${presence.username} is viewing this board`}
        />
      ))}
      {remainingCount > 0 && (
        <div
          className={cn(
            'flex items-center justify-center border-2 border-white bg-slate-100 text-slate-600 font-medium',
            `w-${avatarSize} h-${avatarSize} -ml-2`,
            'transition-transform hover:scale-110 hover:z-10'
          )}
          role="button"
          tabIndex={0}
          aria-label={`${remainingCount} more users viewing`}
        >
          +{remainingCount}
        </div>
      )}
    </div>
  )
}