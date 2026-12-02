import { User } from './user'
import { Card } from './card'
import { Column } from './column'

// Client -> Server events
export interface WSJoinPayload {
  user_id: number
  username: string
  avatar_url: string | null
}

export interface WSPresenceUpdatePayload {
  column_id?: number
  card_id?: number
}

export interface WSCardMovePayload {
  card_id: number
  from_column_id: number
  to_column_id: number
  new_order: number
}

export interface WSCardCreatePayload {
  column_id: number
  title: string
  description?: string
  order?: number
}

export interface WSCardUpdatePayload {
  card_id: number
  title?: string
  description?: string
  assignee_id?: number | null
  order?: number
}

export interface WSCardDeletePayload {
  card_id: number
}

export interface WSColumnCreatePayload {
  name: string
  order?: number
}

export interface WSColumnUpdatePayload {
  column_id: number
  name?: string
  order?: number
}

export interface WSColumnDeletePayload {
  column_id: number
}

export interface WSColumnReorderPayload {
  column_orders: Array<{ id: number; order: number }>
}

// Server -> Client events
export interface WSUserJoinedPayload {
  user_id: number
  username: string
  avatar_url: string | null
}

export interface WSUserLeftPayload {
  user_id: number
}

export interface WSPresenceUpdateEvent {
  user_id: number
  username: string
  avatar_url: string | null
  column_id?: number
  card_id?: number
}

export interface WSCardMovedPayload {
  card_id: number
  from_column_id: number
  to_column_id: number
  new_order: number
  moved_by: number
}

export interface WSCardCreatedPayload {
  card: Card
  column_id: number
  created_by: number
}

export interface WSCardUpdatedPayload {
  card_id: number
  changes: Partial<Card>
  updated_by: number
}

export interface WSCardDeletedPayload {
  card_id: number
  column_id: number
}

export interface WSColumnCreatedPayload {
  column: Column
  created_by: number
}

export interface WSColumnUpdatedPayload {
  column_id: number
  changes: Partial<Column>
  updated_by: number
}

export interface WSColumnDeletedPayload {
  column_id: number
}

export interface WSColumnReorderedPayload {
  column_orders: Array<{ id: number; order: number }>
}

export interface WSErrorPayload {
  code: string
  message: string
}

// Union types for message handling
export type WSClientEventType =
  | 'join'
  | 'leave'
  | 'presence:update'
  | 'card:move'
  | 'card:create'
  | 'card:update'
  | 'card:delete'
  | 'column:create'
  | 'column:update'
  | 'column:delete'
  | 'column:reorder'

export type WSServerEventType =
  | 'user:joined'
  | 'user:left'
  | 'presence:update'
  | 'card:moved'
  | 'card:created'
  | 'card:updated'
  | 'card:deleted'
  | 'column:created'
  | 'column:updated'
  | 'column:deleted'
  | 'column:reordered'
  | 'error'

export interface WSMessage<T = unknown> {
  type: string
  payload: T
}

// Presence type for real-time user indicators
export interface Presence {
  user_id: number
  username: string
  avatar_url: string | null
  column_id?: number
  card_id?: number
  last_seen?: string
  is_active: boolean
}