import React from 'react'
import { cn } from '../../utils/cn'
import { Avatar } from '../ui/Avatar'
import { Presence as PresenceType } from '../../types/websocket'

interface UserPresenceIndicatorProps {
  presence: PresenceType | null
  currentUserId?: number
  size?: 'xs' | 'sm' | 'md'
  showName?: boolean
  className?: string
}

export function UserPresenceIndicator({
  presence,
  currentUserId,
  size = 'sm',
  showName = false,
  className,
}: UserPresenceIndicatorProps) {
  if (!presence || !presence.is_active) return null

  const isCurrentUser = presence.user_id === currentUserId

  return (
    <div
      className={cn('flex items-center gap-1.5', className)}
      title={presence.username}
    >
      <div className="relative">
        <Avatar
          name={presence.username}
          src={presence.avatar_url}
          size={size}
          className={cn('border-2 border-white')}
        />
        <span
          className={cn(
            'absolute bottom-0 right-0 rounded-full border-2 border-white',
            size === 'xs' && 'h-1.5 w-1.5',
            size === 'sm' && 'h-2 w-2',
            size === 'md' && 'h-2.5 w-2.5',
            'bg-green-500'
          )}
          aria-label={isCurrentUser ? 'You are here' : `${presence.username} is here`}
        />
      </div>
      {showName && (
        <span className={cn('text-sm font-medium truncate', size === 'xs' && 'text-xs', isCurrentUser && 'text-primary-700')}>
          {isCurrentUser ? 'You' : presence.username}
        </span>
      )}
    </div>
  )
}