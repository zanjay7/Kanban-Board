import { User } from './user'
import { Column } from './column'
import { BoardMember } from './boardMember'

export interface Board {
  id: number
  name: string
  description: string
  owner: User
  columns_count: number
  cards_count: number
  created_at: string
  updated_at: string
}

export interface BoardDetail extends Board {
  columns: Column[]
  memberships: BoardMember[]
  user_role: string | null
}

export interface CreateBoardData {
  name: string
  description?: string
}

export interface UpdateBoardData {
  name?: string
  description?: string
}