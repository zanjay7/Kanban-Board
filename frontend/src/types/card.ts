import { User } from './user'

export interface Card {
  id: number
  column: number
  title: string
  description: string
  order: number
  assignee: User | null
  assignee_id: number | null
  created_by: User
  created_at: string
  updated_at: string
}

export interface CreateCardData {
  title: string
  description?: string
  order?: number
}

export interface UpdateCardData {
  title?: string
  description?: string
  assignee_id?: number | null
  order?: number
}

export interface MoveCardData {
  to_column_id: number
  new_order: number
}