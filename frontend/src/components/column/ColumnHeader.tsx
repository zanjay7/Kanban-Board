import React from 'react'
import { cn } from '../../utils/cn'
import { Plus, GripVertical, MoreHorizontal, Pen, Trash2 } from 'lucide-react'
import { Dropdown } from '../ui/Dropdown'
import { Button } from '../ui/Button'
import { Column as ColumnType } from '../../types/column'

interface ColumnHeaderProps {
  column: ColumnType
  cardCount: number
  onAddCard: () => void
  onEdit: (column: ColumnType) => void
  onDelete: (columnId: number) => void
  onReorder?: () => void
  isDragging?: boolean
}

export function ColumnHeader({
  column,
  cardCount,
  onAddCard,
  onEdit,
  onDelete,
  onReorder,
  isDragging = false,
}: ColumnHeaderProps) {
  const dropdownOptions = [
    { value: 'edit', label: 'Rename', icon: <Pen className="h-4 w-4" /> },
    { value: 'delete', label: 'Delete column', icon: <Trash2 className="h-4 w-4 text-red-600" /> },
  ]

  const handleDropdownSelect = (value: string) => {
    switch (value) {
      case 'edit':
        onEdit(column)
        break
      case 'delete':
        onDelete(column.id)
        break
    }
  }

  return (
    <div
      className={cn(
        'flex items-center justify-between px-3 py-2',
        'bg-slate-100 rounded-t-lg border-b border-slate-200',
        isDragging && 'bg-primary-50 border-primary-200'
      )}
    >
      <div className="flex items-center gap-2">
        {onReorder && (
          <div className="text-slate-300 cursor-grab active:cursor-grabbing p-1" data-action="drag">
            <GripVertical className="h-5 w-5" />
          </div>
        )}
        <h3 className="font-semibold text-slate-900 truncate flex-1">{column.name}</h3>
        <span className="text-xs font-medium text-slate-600 bg-white px-2 py-0.5 rounded-full">
          {cardCount}
        </span>
      </div>
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          onClick={onAddCard}
          className="h-7 w-7 p-0"
          aria-label="Add card"
        >
          <Plus className="h-4 w-4" />
        </Button>
        <Dropdown
          trigger={<MoreHorizontal className="h-5 w-5 text-slate-400 hover:text-slate-600 p-1 rounded hover:bg-slate-200" />}
          options={dropdownOptions}
          onSelect={handleDropdownSelect}
        />
      </div>
    </div>
  )
}