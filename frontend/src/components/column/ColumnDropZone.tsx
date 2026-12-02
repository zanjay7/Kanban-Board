import React from 'react'
import { useDroppable } from '@dnd-kit/core'
import { cn } from '../../utils/cn'
import { Plus } from 'lucide-react'
import { Column as ColumnType } from '../../types/column'

interface ColumnDropZoneProps {
  column: ColumnType
  children: React.ReactNode
  onAddCard: () => void
  isOver?: boolean
}

export function ColumnDropZone({
  column,
  children,
  onAddCard,
  isOver = false,
}: ColumnDropZoneProps) {
  const { setNodeRef, isOver: isDropOver } = useDroppable({
    id: `column-dropzone-${column.id}`,
  })

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
  }

  return (
    <div
      ref={setNodeRef}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      className={cn(
        'flex-1 min-h-[200px] p-2 space-y-2 transition-colors',
        'bg-slate-50 rounded-b-lg',
        isDropOver && 'bg-primary-50 border-2 border-primary-300',
        isOver && 'bg-primary-50 border-2 border-primary-300'
      )}
      role="list"
      aria-label={`${column.name} cards`}
    >
      {children}
      <button
        type="button"
        onClick={onAddCard}
        className={cn(
          'w-full flex items-center justify-center gap-2 px-3 py-2 text-sm',
          'text-slate-500 hover:text-slate-700',
          'border-2 border-dashed border-slate-300 rounded-lg',
          'hover:border-primary-400 hover:bg-primary-50',
          'transition-colors',
          isDropOver && 'border-primary-400 bg-primary-50 text-primary-700'
        )}
        aria-label={`Add card to ${column.name}`}
      >
        <Plus className="h-4 w-4" />
        <span>Add a card</span>
      </button>
    </div>
  )
}