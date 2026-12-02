import React, { useState } from 'react'
import { cn } from '../../utils/cn'
import { Plus, Users, Pen, Trash2, MoreHorizontal, ChevronDown } from 'lucide-react'
import { Dropdown } from '../ui/Dropdown'
import { Button } from '../ui/Button'
import { Avatar } from '../ui/Avatar'
import { Modal } from '../ui/Modal'
import { Input } from '../ui/Input'
import { PresenceAvatars } from '../presence/PresenceAvatars'
import { BoardDetail } from '../../types/board'
import { User } from '../../types/user'

interface BoardHeaderProps {
  board: BoardDetail
  currentUser: User | null
  presences: { user_id: number; username: string; avatar_url: string | null; is_active: boolean }[]
  onCreateColumn: () => void
  onEditBoard: (board: BoardDetail) => void
  onDeleteBoard: () => void
  onManageMembers: () => void
}

export function BoardHeader({
  board,
  currentUser,
  presences,
  onCreateColumn,
  onEditBoard,
  onDeleteBoard,
  onManageMembers,
}: BoardHeaderProps) {
  const [editingBoard, setEditingBoard] = useState(false)
  const [editName, setEditName] = useState(board.name)

  const isOwner = board.owner.id === currentUser?.id
  const isEditor = board.memberships?.some(
    (m) => m.user_id === currentUser?.id && ['owner', 'editor'].includes(m.role)
  )

  const handleBoardEditSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (editName.trim() && editName !== board.name) {
      onEditBoard({ ...board, name: editName.trim() })
    }
    setEditingBoard(false)
  }

  const boardActions = [
    { value: 'members', label: 'Manage members', icon: <Users className="h-4 w-4" /> },
    isOwner && { value: 'delete', label: 'Delete board', icon: <Trash2 className="h-4 w-4 text-red-600" /> },
  ].filter(Boolean) as Array<{ value: string; label: string; icon: React.ReactNode }>

  const handleActionSelect = (value: string) => {
    switch (value) {
      case 'members':
        onManageMembers()
        break
      case 'delete':
        if (window.confirm('Are you sure you want to delete this board? This cannot be undone.')) {
          onDeleteBoard()
        }
        break
    }
  }

  return (
    <div className="flex items-center justify-between px-4 py-3 bg-white border-b border-slate-200 sticky top-0 z-10">
      <div className="flex items-center gap-4 flex-1 min-w-0">
        {editingBoard ? (
          <form onSubmit={handleBoardEditSubmit} className="flex items-center gap-2 flex-1">
            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="flex-1 px-3 py-2 text-lg font-semibold border border-primary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              autoFocus
              onBlur={handleBoardEditSubmit}
              onKeyDown={(e) => e.key === 'Enter' && handleBoardEditSubmit(e)}
            />
          </form>
        ) : (
          <h1
            className="text-xl font-semibold text-slate-900 truncate cursor-pointer hover:text-primary-600"
            onDoubleClick={() => isOwner && setEditingBoard(true)}
          >
            {board.name}
          </h1>
        )}
      </div>

      <div className="flex items-center gap-3">
        <div className="hidden md:flex items-center gap-2">
          <PresenceAvatars
            presences={presences}
            currentUserId={currentUser?.id}
            maxVisible={5}
            size="sm"
          />
        </div>

        <Dropdown
          trigger={
            <Button variant="ghost" size="sm" className="h-9 w-9 p-0">
              <MoreHorizontal className="h-5 w-5" />
            </Button>
          }
          options={boardActions}
          onSelect={handleActionSelect}
        />

        {(isOwner || isEditor) && (
          <Button variant="outline" size="sm" onClick={onCreateColumn}>
            <Plus className="h-4 w-4 mr-1" />
            Add column
          </Button>
        )}
      </div>
    </div>
  )
}