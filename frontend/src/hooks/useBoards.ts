import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { boardsService } from '../services/boards'
import { Board, BoardDetail, CreateBoardData, UpdateBoardData } from '../types/board'

export function useBoards() {
  return useQuery({
    queryKey: ['boards'],
    queryFn: boardsService.list,
  })
}

export function useBoard(boardId: number) {
  return useQuery({
    queryKey: ['boards', boardId],
    queryFn: () => boardsService.get(boardId),
    enabled: !!boardId,
  })
}

export function useCreateBoard() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: boardsService.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['boards'] })
    },
  })
}

export function useUpdateBoard() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: UpdateBoardData }) => boardsService.update(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ['boards'] })
      queryClient.invalidateQueries({ queryKey: ['boards', id] })
    },
  })
}

export function useDeleteBoard() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: boardsService.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['boards'] })
    },
  })
}

export function useDuplicateBoard() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: boardsService.duplicate,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['boards'] })
    },
  })
}