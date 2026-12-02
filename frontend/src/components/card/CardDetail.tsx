import React, { useState, useEffect } from 'react'
import { Modal } from '../ui/Modal'
import { Input } from '../ui/Input'
import { Button } from '../ui/Button'
import { Avatar } from '../ui/Avatar'
import { Dropdown } from '../ui/Dropdown'
import { cn } from '../../utils/cn'
import { X, UserPlus, Trash2, Pen, Calendar, User } from 'lucide-react'
import { Card as CardType } from '../../types/card'
import { User as UserType } from '../../types/user'
import { boardsService } from '../../services/boards'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'

interface CardDetailProps {
  card: CardType | null
  boardId: number
  columnId: number
  currentUser: UserType | null
  onClose: () => void
  onUpdate: (card: CardType) => void
  onDelete: (cardId: number) => void
}

export function CardDetail({
  card,
  boardId,
  columnId,
  currentUser,
  onClose,
  onUpdate,
  onDelete,
}: CardDetailProps) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [assigneeId, setAssigneeId] = useState<number | null>(null)
  const [showAssigneeDropdown, setShowAssigneeDropdown] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [members, setMembers] = useState<UserType[]>([])

  const queryClient = useQueryClient()

  // Fetch board members for assignee dropdown
  const { data: boardMembers } = useQuery({
    queryKey: ['boards', boardId, 'members'],
    queryFn: () => boardsService.listMembers(boardId),
    enabled: !!boardId,
  })

  useEffect(() => {
    if (boardMembers) {
      setMembers(boardMembers.map((m) => m.user))
    }
  }, [boardMembers])

  useEffect(() => {
    if (card) {
      setTitle(card.title)
      setDescription(card.description || '')
      setAssigneeId(card.assignee_id)
      setIsEditing(false)
    }
  }, [card])

  const updateMutation = useMutation({
    mutationFn: (data: { title: string; description: string; assignee_id: number | null }) =>
      boardsService.updateCard(boardId, columnId, card!.id, data),
    onSuccess: (updatedCard) => {
      onUpdate(updatedCard)
      setIsEditing(false)
      queryClient.invalidateQueries({ queryKey: ['boards', boardId] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => boardsService.deleteCard(boardId, columnId, card!.id),
    onSuccess: () => {
      onDelete(card!.id)
      onClose()
      queryClient.invalidateQueries({ queryKey: ['boards', boardId] })
    },
  })

  const handleSave = () => {
    updateMutation.mutate({ title, description, assignee_id: assigneeId })
  }

  const handleDelete = () => {
    if (window.confirm('Are you sure you want to delete this card?')) {
      deleteMutation.mutate()
    }
  }

  const assigneeOptions = [
    { value: '', label: 'Unassigned' },
    ...members.map((m) => ({
      value: String(m.id),
      label: m.username,
      icon: <Avatar name={m.username} src={m.avatar_url} size="xs" />,
    })),
  ]

  if (!card) return null

  const currentAssignee = members.find((m) => m.id === card.assignee_id)

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title={isEditing ? 'Edit Card' : card.title}
      size="lg"
    >
      {isEditing ? (
        <div className="space-y-4">
          <Input
            label="Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Card title"
            required
          />
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent min-h-[100px] resize-y"
              placeholder="Add a description..."
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Assignee</label>
            <Dropdown
              trigger={
                <div className="flex items-center gap-2 w-full">
                  {assigneeId ? (
                    <>
                      <Avatar name={currentAssignee?.username} src={currentAssignee?.avatar_url} size="xs" />
                      <span>{currentAssignee?.username}</span>
                    </>
                  ) : (
                    <span className="text-slate-500">Unassigned</span>
                  )}
                </div>
              }
              options={assigneeOptions}
              onSelect={(value) => setAssigneeId(value ? Number(value) : null)}
              value={String(assigneeId || '')}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setIsEditing(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} loading={updateMutation.isPending}>
              Save
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-lg font-semibold text-slate-900">{card.title}</h3>
              <p className="text-sm text-slate-500 mt-1">Card ID: {card.id}</p>
            </div>
          </div>

          {card.description && (
            <div className="prose prose-sm max-w-none text-slate-700 whitespace-pre-wrap">
              {card.description}
            </div>
          )}

          <div className="flex items-center gap-4 text-sm text-slate-600 border-t border-slate-100 pt-4">
            <div className="flex items-center gap-1.5">
              <User className="h-4 w-4" />
              <span>Created by {card.created_by.username}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Calendar className="h-4 w-4" />
              <span>{new Date(card.created_at).toLocaleDateString()}</span>
            </div>
          </div>

          {card.assignee && (
            <div className="flex items-center gap-2 p-3 bg-slate-50 rounded-lg">
              <Avatar name={card.assignee.username} src={card.assignee.avatar_url} size="sm" />
              <div>
                <p className="text-sm font-medium text-slate-900">Assigned to</p>
                <p className="text-sm text-slate-600">{card.assignee.username}</p>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="outline" onClick={() => setIsEditing(true)}>
              <Pen className="h-4 w-4 mr-1" />
              Edit
            </Button>
            <Button variant="danger" onClick={handleDelete}>
              <Trash2 className="h-4 w-4 mr-1" />
              Delete
            </Button>
          </div>
        </div>
      )}
    </Modal>
  )
}