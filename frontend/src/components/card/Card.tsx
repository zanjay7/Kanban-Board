import React, { useState } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { cn } from '../../utils/cn'
import { Avatar } from '../ui/Avatar'
import { MoreVertical, Pen, Trash2, UserPlus, GripVertical } from 'lucide-react'
import { Dropdown } from '../ui/Dropdown'
import { Card as CardType } from '../../types/card'
import { User } from '../../types/user'

interface CardProps {
  card: CardType
  currentUser: User | null
  onEdit: (card: CardType) => void
  onDelete: (cardId: number) => void
  onAssign: (cardId: number, assigneeId: number | null) => void
  isDragging?: boolean
}

export function Card({
  card,
  currentUser,
  onEdit,
  onDelete,
  onAssign,
  isDragging = false,
}: CardProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [editTitle, setEditTitle] = useState(card.title)

  const { attributes, listeners, setNodeRef, transform, transition, isDragging: isSortableDragging } = useSortable({
    id: `card-${card.id}`,
    data: { type: 'card', card },
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging || isSortableDragging ? 0.5 : 1,
  }

  const handleClick = (e: React.MouseEvent) => {
    if (!isEditing && !(e.target as HTMLElement).closest('[data-action]')) {
      onEdit(card)
    }
  }

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setIsEditing(false)
  }

  const dropdownOptions = [
    { value: 'edit', label: 'Edit', icon: <Pen className="h-4 w-4" /> },
    {
      value: 'assign',
      label: currentUser && card.assignee?.id === currentUser.id ? 'Unassign me' : 'Assign to me',
      icon: <UserPlus className="h-4 w-4" />,
      disabled: false,
    },
    { value: 'delete', label: 'Delete', icon: <Trash2 className="h-4 w-4 text-red-600" /> },
  ]

  const handleDropdownSelect = (value: string) => {
    switch (value) {
      case 'edit':
        setIsEditing(true)
        break
      case 'assign':
        onAssign(card.id, card.assignee?.id === currentUser?.id ? null : currentUser?.id ?? null)
        break
      case 'delete':
        onDelete(card.id)
        break
    }
  }

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      className={cn(
        'bg-white rounded-lg border border-slate-200 shadow-sm p-3 transition-all',
        'hover:shadow-md hover:border-slate-300',
        isDragging && 'shadow-lg border-primary-300',
        isEditing && 'ring-2 ring-primary-500'
      )}
      style={style as React.CSSProperties}
      onClick={handleClick}
      data-card-id={card.id}
    >
      <div className="flex items-start gap-2">
        <div className="text-slate-300 cursor-grab active:cursor-grabbing p-1" data-action="drag">
          <GripVertical className="h-5 w-5" />
        </div>

        <div className="flex-1 min-w-0">
          {isEditing ? (
            <form onSubmit={handleEditSubmit} className="w-full">
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full px-2 py-1 text-sm border border-primary-300 rounded focus:outline-none focus:ring-1 focus:ring-primary-500"
                autoFocus
                onBlur={handleEditSubmit}
                onKeyDown={(e) => e.key === 'Enter' && handleEditSubmit(e)}
              />
            </form>
          ) : (
            <h3 className="font-medium text-slate-900 truncate">{card.title}</h3>
          )}

          {card.description && (
            <p className="mt-1 text-sm text-slate-500 line-clamp-2">{card.description}</p>
          )}

          {card.assignee && (
            <div className="mt-2 flex items-center gap-1.5">
              <Avatar name={card.assignee.username} src={card.assignee.avatar_url} size="xs" />
              <span className="text-xs text-slate-600">{card.assignee.username}</span>
            </div>
          )}
        </div>

        <Dropdown
          trigger={<MoreVertical className="h-5 w-5 text-slate-400 hover:text-slate-600 p-1 rounded hover:bg-slate-100" />}
          options={dropdownOptions}
          onSelect={handleDropdownSelect}
        />
      </div>
    </div>
  )
}