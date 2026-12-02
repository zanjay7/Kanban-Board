import React, { useState } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { cn } from '../../utils/cn'
import { ColumnHeader } from './ColumnHeader'
import { ColumnDropZone } from './ColumnDropZone'
import { Card } from '../card/Card'
import { Column as ColumnType } from '../../types/column'
import { Card as CardType } from '../../types/card'
import { User } from '../../types/user'

interface ColumnProps {
  column: ColumnType
  cards: CardType[]
  currentUser: User | null
  onAddCard: (columnId: number) => void
  onEditCard: (card: CardType) => void
  onDeleteCard: (cardId: number) => void
  onAssignCard: (cardId: number, assigneeId: number | null) => void
  onEditColumn: (column: ColumnType) => void
  onDeleteColumn: (columnId: number) => void
  onCardMove: (cardId: number, targetColumnId: number, newOrder: number) => void
  isColumnDragging?: boolean
}

export function Column({
  column,
  cards,
  currentUser,
  onAddCard,
  onEditCard,
  onDeleteCard,
  onAssignCard,
  onEditColumn,
  onDeleteColumn,
  onCardMove,
  isColumnDragging = false,
}: ColumnProps) {
  const [editingColumn, setEditingColumn] = useState(false)
  const [editName, setEditName] = useState(column.name)

  const { setNodeRef, isOver } = useDroppable({
    id: `column-${column.id}`,
  })

  const handleColumnEditSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (editName.trim() && editName !== column.name) {
      onEditColumn({ ...column, name: editName.trim() })
    }
    setEditingColumn(false)
  }

  const handleAddCard = () => {
    onAddCard(column.id)
  }

  const renderCards = () => {
    return cards.map((card, index) => (
      <Card
        key={card.id}
        card={card}
        currentUser={currentUser}
        onEdit={onEditCard}
        onDelete={onDeleteCard}
        onAssign={onAssignCard}
      />
    ))
  }

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'flex flex-col min-w-[280px] max-w-[280px] bg-slate-100 rounded-lg shadow-sm',
        'border border-slate-200',
        isOver && 'border-primary-400 bg-primary-50',
        isColumnDragging && 'opacity-50'
      )}
      data-column-id={column.id}
    >
      {editingColumn ? (
        <form onSubmit={handleColumnEditSubmit} className="px-3 py-2">
          <input
            type="text"
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            className="w-full px-2 py-1 text-sm font-semibold border border-primary-300 rounded focus:outline-none focus:ring-1 focus:ring-primary-500"
            autoFocus
            onBlur={handleColumnEditSubmit}
            onKeyDown={(e) => e.key === 'Enter' && handleColumnEditSubmit(e)}
          />
        </form>
      ) : (
        <ColumnHeader
          column={column}
          cardCount={cards.length}
          onAddCard={handleAddCard}
          onEdit={() => setEditingColumn(true)}
          onDelete={onDeleteColumn}
          isDragging={isColumnDragging}
        />
      )}

      <ColumnDropZone
        column={column}
        onAddCard={handleAddCard}
        isOver={isOver}
      >
        {renderCards()}
      </ColumnDropZone>
    </div>
  )
}