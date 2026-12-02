import { Card } from './card'

export interface Column {
  id: number
  board: number
  name: string
  order: number
  cards: Card[]
  cards_count: number
  created_at: string
  updated_at: string
}

export interface CreateColumnData {
  name: string
  order?: number
}

export interface UpdateColumnData {
  name?: string
  order?: number
}

export interface ColumnReorderItem {
  id: number
  order: number
}