import { useEffect, useState, useCallback } from 'react'
import { useWebSocket } from './useWebSocket'
import { User } from '../types/user'
import type { WSPresenceUpdateEvent } from '../types/websocket'

export interface UserPresence {
  user: User
  columnId?: number
  cardId?: number
}

export function usePresence(boardId: number | null, currentUser: User | null) {
  const [presences, setPresences] = useState<Map<number, UserPresence>>(new Map())
  const { on, isConnected, send } = useWebSocket(boardId, currentUser)

  // Update own presence
  const updatePresence = useCallback(
    (columnId?: number, cardId?: number) => {
      send('presence:update', { column_id: columnId, card_id: cardId })
    },
    [send]
  )

  useEffect(() => {
    if (!isConnected) return

    const unsubscribeJoined = on('user:joined', (payload: { user_id: number; username: string; avatar_url: string | null }) => {
      setPresences((prev) => {
        const next = new Map(prev)
        next.set(payload.user_id, {
          user: { id: payload.user_id, username: payload.username, email: '', avatar_url: payload.avatar_url, created_at: '', updated_at: '' },
          columnId: undefined,
          cardId: undefined,
        })
        return next
      })
    })

    const unsubscribeLeft = on('user:left', (payload: { user_id: number }) => {
      setPresences((prev) => {
        const next = new Map(prev)
        next.delete(payload.user_id)
        return next
      })
    })

    const unsubscribePresence = on('presence:update', (payload: WSPresenceUpdateEvent) => {
      setPresences((prev) => {
        const next = new Map(prev)
        const existing = next.get(payload.user_id)
        if (existing) {
          next.set(payload.user_id, {
            ...existing,
            columnId: payload.column_id,
            cardId: payload.card_id,
          })
        } else {
          next.set(payload.user_id, {
            user: { id: payload.user_id, username: payload.username, email: '', avatar_url: payload.avatar_url, created_at: '', updated_at: '' },
            columnId: payload.column_id,
            cardId: payload.card_id,
          })
        }
        return next
      })
    })

    return () => {
      unsubscribeJoined()
      unsubscribeLeft()
      unsubscribePresence()
    }
  }, [on, isConnected])

  const getPresencesForColumn = useCallback(
    (columnId: number) => {
      return Array.from(presences.values()).filter((p) => p.columnId === columnId)
    },
    [presences]
  )

  const getPresencesForCard = useCallback(
    (cardId: number) => {
      return Array.from(presences.values()).filter((p) => p.cardId === cardId)
    },
    [presences]
  )

  const getOtherPresences = useCallback(() => {
    if (!currentUser) return Array.from(presences.values())
    return Array.from(presences.values()).filter((p) => p.user.id !== currentUser.id)
  }, [presences, currentUser])

  return {
    presences: Array.from(presences.values()),
    updatePresence,
    getPresencesForColumn,
    getPresencesForCard,
    getOtherPresences,
  }
}