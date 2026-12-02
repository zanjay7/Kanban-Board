import { useState, useEffect } from 'react'
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { Column } from '../column/Column'
import { CardDetail } from '../card/CardDetail'
import { Modal } from '../ui/Modal'
import { Input } from '../ui/Input'
import { BoardHeader } from './BoardHeader'
import { Column as ColumnType } from '../../types/column'
import { Card as CardType } from '../../types/card'
import { User } from '../../types/user'
import { boardsService } from '../../services/boards'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { wsService } from '../../services/websocket'

interface BoardViewProps {
  boardId: number
  currentUser: User | null
  onClose?: () => void
}

export function BoardView({ boardId, currentUser, onClose }: BoardViewProps) {
  const queryClient = useQueryClient()
  const [selectedCard, setSelectedCard] = useState<CardType | null>(null)
  const [selectedColumn, setSelectedColumn] = useState<ColumnType | null>(null)
  const [showCreateColumn, setShowCreateColumn] = useState(false)
  const [newColumnName, setNewColumnName] = useState('')
  const [showMembersModal, setShowMembersModal] = useState(false)
  const [columns, setColumns] = useState<ColumnType[]>([])
  const [cardsByColumn, setCardsByColumn] = useState<Record<number, CardType[]>>({})
  const [presences, setPresences] = useState<Array<{ user_id: number; username: string; avatar_url: string | null; is_active: boolean }>>([])

  // Fetch board with columns and cards
  const { data: board, isLoading, error } = useQuery({
    queryKey: ['boards', boardId],
    queryFn: () => boardsService.get(boardId),
    enabled: !!boardId,
  })

  // Update local state when board data changes
  useEffect(() => {
    if (board) {
      setColumns(board.columns || [])
      const cardsMap: Record<number, CardType[]> = {}
      board.columns?.forEach((col: ColumnType) => {
        if (col.id !== undefined) {
          cardsMap[col.id] = col.cards || []
        }
      })
      setCardsByColumn(cardsMap)
    }
  }, [board])

  // WebSocket connection for real-time updates
  useEffect(() => {
    if (!boardId || !currentUser) return

    // Connect WebSocket
    wsService.connect(boardId, currentUser)

    // Set up event handlers
    const cleanup: (() => void)[] = []

    const handleWebSocketMessage = (type: string, payload: unknown) => {
      switch (type) {
        case 'card:created': {
          const p = payload as { column_id: number; card: CardType }
          setCardsByColumn((prev) => ({
            ...prev,
            [p.column_id]: [...(prev[p.column_id] || []), p.card],
          }))
          queryClient.invalidateQueries({ queryKey: ['boards', boardId] })
          break
        }
        case 'card:moved': {
          const p = payload as { card_id: number; from_column_id: number; to_column_id: number; new_order: number; card?: CardType }
          setCardsByColumn((prev) => {
            const newState = { ...prev }
            if (newState[p.from_column_id]) {
              newState[p.from_column_id] = newState[p.from_column_id].filter((c) => c.id !== p.card_id)
            }
            if (!newState[p.to_column_id]) newState[p.to_column_id] = []
            const card = newState[p.from_column_id]?.find((c) => c.id === p.card_id) || p.card
            if (card) {
              newState[p.to_column_id] = [
                ...newState[p.to_column_id].filter((c) => c.id !== p.card_id),
                { ...card, column: p.to_column_id, order: p.new_order },
              ].sort((a, b) => a.order - b.order)
            }
            return newState
          })
          queryClient.invalidateQueries({ queryKey: ['boards', boardId] })
          break
        }
        case 'card:updated': {
          const p = payload as { card_id: number; changes: Partial<CardType> }
          setCardsByColumn((prev) => {
            const newState = { ...prev }
            Object.keys(newState).forEach((colId) => {
              newState[Number(colId)] = newState[Number(colId)].map((c) =>
                c.id === p.card_id ? { ...c, ...p.changes } : c
              )
            })
            return newState
          })
          if (selectedCard?.id === p.card_id) {
            setSelectedCard((prev) => (prev ? { ...prev, ...p.changes } : null))
          }
          queryClient.invalidateQueries({ queryKey: ['boards', boardId] })
          break
        }
        case 'card:deleted': {
          const p = payload as { card_id: number; column_id: number }
          setCardsByColumn((prev) => {
            const newState = { ...prev }
            if (newState[p.column_id]) {
              newState[p.column_id] = newState[p.column_id].filter((c) => c.id !== p.card_id)
            }
            return newState
          })
          if (selectedCard?.id === p.card_id) {
            setSelectedCard(null)
          }
          queryClient.invalidateQueries({ queryKey: ['boards', boardId] })
          break
        }
        case 'column:created': {
          const p = payload as { column: ColumnType }
          setColumns((prev) => [...prev, p.column].sort((a, b) => a.order - b.order))
          setCardsByColumn((prev) => ({ ...prev, [p.column.id]: [] }))
          queryClient.invalidateQueries({ queryKey: ['boards', boardId] })
          break
        }
        case 'column:updated': {
          const p = payload as { column_id: number; changes: Partial<ColumnType> }
          setColumns((prev) =>
            prev.map((c) => (c.id === p.column_id ? { ...c, ...p.changes } : c)).sort((a, b) => a.order - b.order)
          )
          queryClient.invalidateQueries({ queryKey: ['boards', boardId] })
          break
        }
        case 'column:deleted': {
          const p = payload as { column_id: number }
          setColumns((prev) => prev.filter((c) => c.id !== p.column_id))
          setCardsByColumn((prev) => {
            const newState = { ...prev }
            delete newState[p.column_id]
            return newState
          })
          queryClient.invalidateQueries({ queryKey: ['boards', boardId] })
          break
        }
        case 'column:reordered': {
          const p = payload as { column_orders: Array<{ id: number; order: number }> }
          setColumns((prev) =>
            p.column_orders.map((co) => prev.find((c) => c.id === co.id)).filter(Boolean).map((c, idx) => ({ ...c!, order: p.column_orders[idx].order }))
          )
          queryClient.invalidateQueries({ queryKey: ['boards', boardId] })
          break
        }
        case 'user:joined': {
          const p = payload as { user_id: number; username: string; avatar_url: string | null }
          setPresences((prev) => [...prev.filter((p) => p.user_id !== p.user_id), { ...p, is_active: true }])
          break
        }
        case 'user:left': {
          const payloadData = payload as { user_id: number }
          setPresences((prev) => prev.filter((p) => p.user_id !== payloadData.user_id))
          break
        }
        case 'presence:update': {
          const p = payload as { user_id: number; username: string; avatar_url: string | null; is_active: boolean }
          setPresences((prev) => [...prev.filter((p) => p.user_id !== p.user_id), { ...p, is_active: true }])
          break
        }
      }
    }

    cleanup.push(wsService.on('card:created', (p) => handleWebSocketMessage('card:created', p)))
    cleanup.push(wsService.on('card:moved', (p) => handleWebSocketMessage('card:moved', p)))
    cleanup.push(wsService.on('card:updated', (p) => handleWebSocketMessage('card:updated', p)))
    cleanup.push(wsService.on('card:deleted', (p) => handleWebSocketMessage('card:deleted', p)))
    cleanup.push(wsService.on('column:created', (p) => handleWebSocketMessage('column:created', p)))
    cleanup.push(wsService.on('column:updated', (p) => handleWebSocketMessage('column:updated', p)))
    cleanup.push(wsService.on('column:deleted', (p) => handleWebSocketMessage('column:deleted', p)))
    cleanup.push(wsService.on('column:reordered', (p) => handleWebSocketMessage('column:reordered', p)))
    cleanup.push(wsService.on('user:joined', (p) => handleWebSocketMessage('user:joined', p)))
    cleanup.push(wsService.on('user:left', (p) => handleWebSocketMessage('user:left', p)))
    cleanup.push(wsService.on('presence:update', (p) => handleWebSocketMessage('presence:update', p)))

    return () => {
      cleanup.forEach(c => c())
      wsService.disconnect()
    }
  }, [boardId, currentUser, queryClient, selectedCard])

  // Mutations
  const createColumnMutation = useMutation({
    mutationFn: (name: string) => boardsService.createColumn(boardId, { name, order: columns.length }),
    onSuccess: (newColumn) => {
      setColumns((prev) => [...prev, newColumn].sort((a, b) => a.order - b.order))
      setCardsByColumn((prev) => ({ ...prev, [newColumn.id]: [] }))
      setShowCreateColumn(false)
      setNewColumnName('')
      queryClient.invalidateQueries({ queryKey: ['boards', boardId] })
    },
  })

  const updateColumnMutation = useMutation({
    mutationFn: (column: ColumnType) => boardsService.updateColumn(boardId, column.id, column),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['boards', boardId] })
    },
  })

  const deleteColumnMutation = useMutation({
    mutationFn: (columnId: number) => boardsService.deleteColumn(boardId, columnId),
    onSuccess: (_, columnId) => {
      setColumns((prev) => prev.filter((c) => c.id !== columnId))
      setCardsByColumn((prev) => {
        const newState = { ...prev }
        delete newState[columnId]
        return newState
      })
      queryClient.invalidateQueries({ queryKey: ['boards', boardId] })
    },
  })

  const createCardMutation = useMutation({
    mutationFn: ({ columnId, title }: { columnId: number; title: string }) =>
      boardsService.createCard(boardId, columnId, { title, description: '', order: (cardsByColumn[columnId]?.length || 0) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['boards', boardId] })
    },
  })

  const updateCardMutation = useMutation({
    mutationFn: ({ columnId, cardId, data }: { columnId: number; cardId: number; data: Partial<CardType> }) =>
      boardsService.updateCard(boardId, columnId, cardId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['boards', boardId] })
    },
  })

  const deleteCardMutation = useMutation({
    mutationFn: ({ columnId, cardId }: { columnId: number; cardId: number }) =>
      boardsService.deleteCard(boardId, columnId, cardId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['boards', boardId] })
    },
  })

  const moveCardMutation = useMutation({
    mutationFn: ({
      cardId,
      fromColumnId,
      toColumnId,
      newOrder,
    }: {
      cardId: number
      fromColumnId: number
      toColumnId: number
      newOrder: number
    }) => boardsService.moveCard(boardId, fromColumnId, cardId, { to_column_id: toColumnId, new_order: newOrder }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['boards', boardId] })
    },
    onError: () => {
      // Revert optimistic update on error
      queryClient.invalidateQueries({ queryKey: ['boards', boardId] })
    },
  })

  // Drag and drop sensors
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  // Handlers
  const handleCreateColumn = () => {
    if (newColumnName.trim()) {
      createColumnMutation.mutate(newColumnName.trim())
    }
  }

  const handleAddCard = (columnId: number) => {
    const title = window.prompt('Enter card title:')
    if (title?.trim()) {
      createCardMutation.mutate({ columnId, title: title.trim() })
    }
  }

  const handleEditCard = (card: CardType) => {
    setSelectedCard(card)
    setSelectedColumn(columns.find((c) => c.id === card.column) || null)
  }

  const handleDeleteCard = (cardId: number) => {
    const card = Object.values(cardsByColumn).flat().find((c) => c.id === cardId)
    if (card) {
      deleteCardMutation.mutate({ columnId: card.column, cardId })
    }
  }

  const handleAssignCard = (cardId: number, assigneeId: number | null) => {
    const card = Object.values(cardsByColumn).flat().find((c) => c.id === cardId)
    if (card) {
      updateCardMutation.mutate({ columnId: card.column, cardId, data: { assignee_id: assigneeId } })
    }
  }

  const handleEditColumn = (column: ColumnType) => {
    updateColumnMutation.mutate(column)
  }

  const handleDeleteColumn = (columnId: number) => {
    if (window.confirm('Delete this column and all its cards?')) {
      deleteColumnMutation.mutate(columnId)
    }
  }

  const handleBoardDelete = () => {
    if (window.confirm('Delete this board and all its columns and cards?')) {
      if (onClose) onClose()
    }
  }

  const handleCardMove = (cardId: number, targetColumnId: number, newOrder: number) => {
    const card = Object.values(cardsByColumn).flat().find((c) => c.id === cardId)
    if (card && card.column !== targetColumnId) {
      // Send via WebSocket for real-time sync
      wsService.moveCard(cardId, card.column, targetColumnId, newOrder)
      // Also call REST API for persistence
      moveCardMutation.mutate({ cardId, fromColumnId: card.column, toColumnId: targetColumnId, newOrder })
    }
  }

  const handleCardUpdate = (updatedCard: CardType) => {
    // First find current column
    const card = Object.values(cardsByColumn).flat().find((c) => c.id === updatedCard.id)
    const currentColumnId = card?.column ?? updatedCard.column
    // Update local state
    setCardsByColumn((prev) => {
      const newState = { ...prev }
      Object.keys(newState).forEach((colId) => {
        newState[Number(colId)] = newState[Number(colId)].map((c) => (c.id === updatedCard.id ? updatedCard : c))
      })
      return newState
    })
    setSelectedCard(updatedCard)
    // Update via API
    updateCardMutation.mutate({ columnId: currentColumnId, cardId: updatedCard.id, data: updatedCard })
  }

  const handleCardDelete = (cardId: number) => {
    const card = Object.values(cardsByColumn).flat().find((c) => c.id === cardId)
    if (card) {
      deleteCardMutation.mutate({ columnId: card.column, cardId })
    }
    setSelectedCard(null)
  }

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event

    if (!over) return

    const activeId = active.id as string
    const overId = over.id as string

    // Card moved within same column or to different column
    if (activeId.startsWith('card-') && overId.startsWith('card-')) {
      // Card to card reorder - handled by @dnd-kit/sortable
      return
    }

    if (activeId.startsWith('card-') && (overId.startsWith('column-dropzone-') || overId.startsWith('column-'))) {
      const cardId = Number(activeId.replace('card-', ''))
      const targetColumnId = overId.startsWith('column-dropzone-')
        ? Number(overId.replace('column-dropzone-', ''))
        : Number(overId.replace('column-', ''))
      const targetColumnCards = cardsByColumn[targetColumnId] || []
      const newOrder = targetColumnCards.length

      handleCardMove(cardId, targetColumnId, newOrder)
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-500 border-t-transparent" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-screen text-red-600">
        Failed to load board
      </div>
    )
  }

  if (!board) return null

  const isOwner = board.owner.id === currentUser?.id
  const isEditor = board.memberships?.some(
    (m) => m.user_id === currentUser?.id && ['owner', 'editor'].includes(m.role)
  )

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext items={columns.map((c) => `column-${c.id}`)} strategy={verticalListSortingStrategy}>
        <div className="flex flex-col h-screen bg-slate-100">
          <BoardHeader
            board={board}
            currentUser={currentUser}
            presences={presences}
            onCreateColumn={() => setShowCreateColumn(true)}
            onEditBoard={(b) => updateColumnMutation.mutate({ ...b } as any)} // TODO: separate board update
            onDeleteBoard={handleBoardDelete}
            onManageMembers={() => setShowMembersModal(true)}
          />

          <div className="flex-1 overflow-x-auto p-4">
            <div className="flex gap-4 min-w-max pb-4">
              {columns.map((column) => (
                <Column
                  key={column.id}
                  column={column}
                  cards={cardsByColumn[column.id] || []}
                  currentUser={currentUser}
                  onAddCard={handleAddCard}
                  onEditCard={handleEditCard}
                  onDeleteCard={handleDeleteCard}
                  onAssignCard={handleAssignCard}
                  onEditColumn={handleEditColumn}
                  onDeleteColumn={handleDeleteColumn}
                  onCardMove={handleCardMove}
                />
              ))}

              {(isOwner || isEditor) && (
                <div className="min-w-[280px] max-w-[280px] flex-shrink-0">
                  <button
                    onClick={() => setShowCreateColumn(true)}
                    className="w-full h-[280px] border-2 border-dashed border-slate-300 rounded-lg bg-white/50 hover:border-primary-400 hover:bg-primary-50 transition-colors flex flex-col items-center justify-center gap-2 text-slate-500"
                  >
                    <span className="text-3xl">+</span>
                    <span className="font-medium">Add column</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </SortableContext>

      {/* Create Column Modal */}
      <Modal
        isOpen={showCreateColumn}
        onClose={() => {
          setShowCreateColumn(false)
          setNewColumnName('')
        }}
        title="Create Column"
        size="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault()
            handleCreateColumn()
          }}
          className="space-y-4"
        >
          <Input
            label="Column name"
            value={newColumnName}
            onChange={(e) => setNewColumnName(e.target.value)}
            placeholder="e.g., To Do, In Progress, Done"
            autoFocus
            required
          />
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setShowCreateColumn(false)
                setNewColumnName('')
              }}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:text-slate-900"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createColumnMutation.isPending || !newColumnName.trim()}
              className="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {createColumnMutation.isPending ? 'Creating...' : 'Create'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Card Detail Modal */}
      {selectedCard && selectedColumn && (
        <CardDetail
          card={selectedCard}
          boardId={boardId}
          columnId={selectedColumn.id}
          currentUser={currentUser}
          onClose={() => {
            setSelectedCard(null)
            setSelectedColumn(null)
          }}
          onUpdate={handleCardUpdate}
          onDelete={handleCardDelete}
        />
      )}

      {/* Members Modal - TODO */}
      {showMembersModal && (
        <Modal
          isOpen={showMembersModal}
          onClose={() => setShowMembersModal(false)}
          title="Manage Members"
          size="md"
        >
          <div className="text-center py-8 text-slate-500">
            Member management coming soon
          </div>
        </Modal>
      )}
    </DndContext>
  )
}

// Keyboard coordinates for accessibility
function sortableKeyboardCoordinates() {
  // Implementation for keyboard-based drag and drop
  return { x: 0, y: 0 }
}