import { useEffect, useRef, useCallback, useState } from 'react'
import { wsService } from '../services/websocket'
import { User } from '../types/user'
import type { WSServerEventType } from '../types/websocket'

export function useWebSocket(boardId: number | null, user: User | null) {
  const [isConnected, setIsConnected] = useState(false)
  const cleanupRef = useRef<(() => void)[]>([])

  useEffect(() => {
    if (!boardId || !user) {
      wsService.disconnect()
      setIsConnected(false)
      return
    }

    let mounted = true

    wsService.connect(boardId, user)
      .then(() => {
        if (mounted) setIsConnected(true)
      })
      .catch((error) => {
        console.error('WebSocket connection failed:', error)
        if (mounted) setIsConnected(false)
      })

    // Check connection status periodically
    const interval = setInterval(() => {
      if (mounted) setIsConnected(wsService.connected)
    }, 1000)

    return () => {
      mounted = false
      clearInterval(interval)
      wsService.disconnect()
      setIsConnected(false)
    }
  }, [boardId, user])

  const on = useCallback(<T>(event: WSServerEventType, handler: (payload: T) => void) => {
    const cleanup = wsService.on(event, handler as (payload: unknown) => void)
    cleanupRef.current.push(cleanup)
    return cleanup
  }, [])

  const send = useCallback((type: string, payload: unknown) => {
    wsService.send(type as any, payload)
  }, [])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanupRef.current.forEach((cleanup) => cleanup())
      cleanupRef.current = []
    }
  }, [])

  return { isConnected, on, send }
}