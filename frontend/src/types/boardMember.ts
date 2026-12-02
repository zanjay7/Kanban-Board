import { User } from './user'

export type MemberRole = 'owner' | 'editor' | 'viewer'

export interface BoardMember {
  id: number
  user: User
  user_id: number
  role: MemberRole
  joined_at: string
}

export interface AddMemberData {
  user_id: number
  role: MemberRole
}

export interface UpdateMemberRoleData {
  role: MemberRole
}