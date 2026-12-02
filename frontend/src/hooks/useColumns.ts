import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { boardsService } from '../services/boards'
import { Column, CreateColumnData, UpdateColumnData, ColumnReorderItem } from '../types/column'

export function useColumns(boardId: number) {
  return useQuery({
    queryKey: ['boards', boardId, 'columns'],
    queryFn: () => boardsService.listColumns(boardId),
    enabled: !!boardId,
  })
}

export function useCreateColumn(boardId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: CreateColumnData) => boardsService.createColumn(boardId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['boards', boardId, 'columns'] })
      queryClient.invalidateQueries({ queryKey: ['boards', boardId] })
    },
  })
}

export function useUpdateColumn(boardId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ columnId, data }: { columnId: number; data: UpdateColumnData }) =>
      boardsService.updateColumn(boardId, columnId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['boards', boardId, 'columns'] })
      queryClient.invalidateQueries({ queryKey: ['boards', boardId] })
    },
  })
}

export function useDeleteColumn(boardId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (columnId: number) => boardsService.deleteColumn(boardId, columnId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['boards', boardId, 'columns'] })
      queryClient.invalidateQueries({ queryKey: ['boards', boardId] })
    },
  })
}

export function useReorderColumns(boardId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (columnOrders: ColumnReorderItem[]) => boardsService.reorderColumns(boardId, columnOrders),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['boards', boardId, 'columns'] })
      queryClient.invalidateQueries({ queryKey: ['boards', boardId] })
    },
  })
}