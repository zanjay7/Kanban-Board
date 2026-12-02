import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { boardsService } from '../services/boards'
import { Card, CreateCardData, UpdateCardData, MoveCardData } from '../types/card'

export function useCards(boardId: number, columnId: number) {
  return useQuery({
    queryKey: ['boards', boardId, 'columns', columnId, 'cards'],
    queryFn: () => boardsService.listCards(boardId, columnId),
    enabled: !!boardId && !!columnId,
  })
}

export function useCreateCard(boardId: number, columnId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: CreateCardData) => boardsService.createCard(boardId, columnId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['boards', boardId, 'columns', columnId, 'cards'] })
      queryClient.invalidateQueries({ queryKey: ['boards', boardId] })
    },
  })
}

export function useUpdateCard(boardId: number, columnId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ cardId, data }: { cardId: number; data: UpdateCardData }) =>
      boardsService.updateCard(boardId, columnId, cardId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['boards', boardId, 'columns', columnId, 'cards'] })
      queryClient.invalidateQueries({ queryKey: ['boards', boardId] })
    },
  })
}

export function useDeleteCard(boardId: number, columnId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (cardId: number) => boardsService.deleteCard(boardId, columnId, cardId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['boards', boardId, 'columns', columnId, 'cards'] })
      queryClient.invalidateQueries({ queryKey: ['boards', boardId] })
    },
  })
}

export function useMoveCard(boardId: number, columnId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ cardId, data }: { cardId: number; data: MoveCardData }) =>
      boardsService.moveCard(boardId, columnId, cardId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['boards', boardId, 'columns', columnId, 'cards'] })
      queryClient.invalidateQueries({ queryKey: ['boards', boardId] })
    },
  })
}