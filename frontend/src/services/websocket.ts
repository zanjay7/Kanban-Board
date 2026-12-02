import type {
  WSMessage,
  WSClientEventType,
  WSServerEventType,
  WSJoinPayload,
  WSPresenceUpdatePayload,
  WSCardMovePayload,
  WSCardCreatePayload,
  WSCardUpdatePayload,
  WSCardDeletePayload,
  WSColumnCreatePayload,
  WSColumnUpdatePayload,
  WSColumnDeletePayload,
  WSColumnReorderPayload,
} from '../types/websocket'

type EventHandler = (payload: unknown) => void

export class WebSocketService {
  private ws: WebSocket | null = null
  private boardId: number | null = null
  private userId: number | null = null
  private username: string | null = null
  private avatarUrl: string | null = null
  private reconnectAttempts = 0
  private maxReconnectAttempts = 5
  private reconnectDelay = 1000
  private handlers: Map<string, Set<EventHandler>> = new Map()
  private isConnecting = false
  private shouldReconnect = true

  connect(boardId: number, user: { id: number; username: string; avatar_url: string | null }): Promise<void> {
    if (this.ws?.readyState === WebSocket.OPEN && this.boardId === boardId) {
      return Promise.resolve()
    }

    this.boardId = boardId
    this.userId = user.id
    this.username = user.username
    this.avatarUrl = user.avatar_url
    this.shouldReconnect = true

    return new Promise((resolve, reject) => {
      const wsUrl = `${import.meta.env.VITE_WS_URL || 'ws://localhost:8000'}/ws/boards/${boardId}/`
      this.ws = new WebSocket(wsUrl)
      this.isConnecting = true

      this.ws.onopen = () => {
        this.isConnecting = false
        this.reconnectAttempts = 0
        this.send('join', {
          user_id: this.userId,
          username: this.username,
          avatar_url: this.avatarUrl,
        } as WSJoinPayload)
        resolve()
      }

      this.ws.onmessage = (event) => {
        try {
          const message: WSMessage = JSON.parse(event.data)
          this.handleMessage(message)
        } catch (error) {
          console.error('Failed to parse WS message:', error)
        }
      }

      this.ws.onclose = () => {
        this.isConnecting = false
        if (this.shouldReconnect && this.reconnectAttempts < this.maxReconnectAttempts) {
          this.reconnectAttempts++
          setTimeout(() => this.connect(boardId, user), this.reconnectDelay * this.reconnectAttempts)
        }
      }

      this.ws.onerror = (error) => {
        this.isConnecting = false
        reject(error)
      }
    })
  }

  disconnect(): void {
    this.shouldReconnect = false
    if (this.ws) {
      this.send('leave', {})
      this.ws.close(1000)
      this.ws = null
    }
    this.boardId = null
    this.handlers.clear()
  }

  send(type: WSClientEventType, payload: unknown): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type, payload }))
    }
  }

  on(event: WSServerEventType, handler: EventHandler): () => void {
    if (!this.handlers.has(event)) {
      this.handlers.set(event, new Set())
    }
    this.handlers.get(event)!.add(handler)
    return () => this.off(event, handler)
  }

  off(event: WSServerEventType, handler: EventHandler): void {
    this.handlers.get(event)?.delete(handler)
  }

  private handleMessage(message: WSMessage): void {
    const handlers = this.handlers.get(message.type)
    if (handlers) {
      handlers.forEach((handler) => handler(message.payload))
    }
  }

  // Convenience methods for sending events
  updatePresence(columnId?: number, cardId?: number): void {
    this.send('presence:update', { column_id: columnId, card_id: cardId } as WSPresenceUpdatePayload)
  }

  moveCard(cardId: number, fromColumnId: number, toColumnId: number, newOrder: number): void {
    this.send('card:move', {
      card_id: cardId,
      from_column_id: fromColumnId,
      to_column_id: toColumnId,
      new_order: newOrder,
    } as WSCardMovePayload)
  }

  createCard(columnId: number, title: string, description?: string, order?: number): void {
    this.send('card:create', {
      column_id: columnId,
      title,
      description,
      order,
    } as WSCardCreatePayload)
  }

  updateCard(cardId: number, changes: Partial<{ title: string; description: string; assignee_id: number | null; order: number }>): void {
    this.send('card:update', { card_id: cardId, ...changes } as WSCardUpdatePayload)
  }

  deleteCard(cardId: number): void {
    this.send('card:delete', { card_id: cardId } as WSCardDeletePayload)
  }

  createColumn(name: string, order?: number): void {
    this.send('column:create', { name, order } as WSColumnCreatePayload)
  }

  updateColumn(columnId: number, changes: Partial<{ name: string; order: number }>): void {
    this.send('column:update', { column_id: columnId, ...changes } as WSColumnUpdatePayload)
  }

  deleteColumn(columnId: number): void {
    this.send('column:delete', { column_id: columnId } as WSColumnDeletePayload)
  }

  reorderColumns(columnOrders: Array<{ id: number; order: number }>): void {
    this.send('column:reorder', { column_orders: columnOrders } as WSColumnReorderPayload)
  }

  get connected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN
  }
}

export const wsService = new WebSocketService()