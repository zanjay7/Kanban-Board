import api from './api'
import { Board, BoardDetail, CreateBoardData, UpdateBoardData } from '../types/board'
import { BoardMember, AddMemberData, UpdateMemberRoleData } from '../types/boardMember'
import { Column, CreateColumnData, UpdateColumnData, ColumnReorderItem } from '../types/column'
import { Card, CreateCardData, UpdateCardData, MoveCardData } from '../types/card'

export const boardsService = {
  // Boards
  async list(): Promise<Board[]> {
    const response = await api.get('/boards/')
    return response.data.results
  },

  async create(data: CreateBoardData): Promise<BoardDetail> {
    const response = await api.post('/boards/', data)
    return response.data
  },

  async get(id: number): Promise<BoardDetail> {
    const response = await api.get(`/boards/${id}/`)
    return response.data
  },

  async update(id: number, data: UpdateBoardData): Promise<BoardDetail> {
    const response = await api.patch(`/boards/${id}/`, data)
    return response.data
  },

  async delete(id: number): Promise<void> {
    await api.delete(`/boards/${id}/`)
  },

  async duplicate(id: number): Promise<BoardDetail> {
    const response = await api.post(`/boards/${id}/duplicate/`)
    return response.data
  },

  // Alias for delete (used in UI)
  deleteBoard(id: number): Promise<void> {
    return this.delete(id)
  },

  // Aliases for board operations (matching Dashboard.tsx usage)
  listBoards(): Promise<Board[]> {
    return this.list()
  },
  createBoard(data: CreateBoardData): Promise<BoardDetail> {
    return this.create(data)
  },
  updateBoard(id: number, data: UpdateBoardData): Promise<BoardDetail> {
    return this.update(id, data)
  },
  duplicateBoard(id: number): Promise<BoardDetail> {
    return this.duplicate(id)
  },

  // Board Members
  async listMembers(boardId: number): Promise<BoardMember[]> {
    const response = await api.get(`/boards/${boardId}/members/`)
    return response.data.results
  },

  async addMember(boardId: number, data: AddMemberData): Promise<BoardMember> {
    const response = await api.post(`/boards/${boardId}/members/`, data)
    return response.data
  },

  async updateMemberRole(boardId: number, userId: number, data: UpdateMemberRoleData): Promise<BoardMember> {
    const response = await api.patch(`/boards/${boardId}/members/${userId}/`, data)
    return response.data
  },

  async removeMember(boardId: number, userId: number): Promise<void> {
    await api.delete(`/boards/${boardId}/members/${userId}/`)
  },

  // Columns
  async listColumns(boardId: number): Promise<Column[]> {
    const response = await api.get(`/boards/${boardId}/columns/`)
    return response.data.results
  },

  async createColumn(boardId: number, data: CreateColumnData): Promise<Column> {
    const response = await api.post(`/boards/${boardId}/columns/`, data)
    return response.data
  },

  async updateColumn(boardId: number, columnId: number, data: UpdateColumnData): Promise<Column> {
    const response = await api.patch(`/boards/${boardId}/columns/${columnId}/`, data)
    return response.data
  },

  async deleteColumn(boardId: number, columnId: number): Promise<void> {
    await api.delete(`/boards/${boardId}/columns/${columnId}/`)
  },

  async reorderColumns(boardId: number, columnOrders: ColumnReorderItem[]): Promise<Column[]> {
    const response = await api.post(`/boards/${boardId}/columns/reorder/`, { column_orders: columnOrders })
    return response.data
  },

  // Cards
  async listCards(boardId: number, columnId: number): Promise<Card[]> {
    const response = await api.get(`/boards/${boardId}/columns/${columnId}/cards/`)
    return response.data.results
  },

  async createCard(boardId: number, columnId: number, data: CreateCardData): Promise<Card> {
    const response = await api.post(`/boards/${boardId}/columns/${columnId}/cards/`, data)
    return response.data
  },

  async getCard(boardId: number, columnId: number, cardId: number): Promise<Card> {
    const response = await api.get(`/boards/${boardId}/columns/${columnId}/cards/${cardId}/`)
    return response.data
  },

  async updateCard(boardId: number, columnId: number, cardId: number, data: UpdateCardData): Promise<Card> {
    const response = await api.patch(`/boards/${boardId}/columns/${columnId}/cards/${cardId}/`, data)
    return response.data
  },

  async deleteCard(boardId: number, columnId: number, cardId: number): Promise<void> {
    await api.delete(`/boards/${boardId}/columns/${columnId}/cards/${cardId}/`)
  },

  async moveCard(boardId: number, columnId: number, cardId: number, data: MoveCardData): Promise<Card> {
    const response = await api.post(`/boards/${boardId}/columns/${columnId}/cards/${cardId}/move/`, data)
    return response.data
  },
}