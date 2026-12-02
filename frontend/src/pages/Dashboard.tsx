import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, LogOut, MoreVertical, Pen, Trash2, Copy, Users } from 'lucide-react'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { Input } from '../components/ui/Input'
import { Dropdown } from '../components/ui/Dropdown'
import { Avatar } from '../components/ui/Avatar'
import { boardsService } from '../services/boards'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../context/AuthContext'
import { Board as BoardType } from '../types/board'

export function Dashboard() {
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const queryClient = useQueryClient()
  const [showCreateBoard, setShowCreateBoard] = useState(false)
  const [newBoardName, setNewBoardName] = useState('')
  const [newBoardDescription, setNewBoardDescription] = useState('')
  const [editingBoard, setEditingBoard] = useState<BoardType | null>(null)
  const [editBoardName, setEditBoardName] = useState('')

  const { data: boards, isLoading, error } = useQuery({
    queryKey: ['boards'],
    queryFn: () => boardsService.listBoards(),
  })

  const createBoardMutation = useMutation({
    mutationFn: (data: { name: string; description: string }) => boardsService.createBoard(data),
    onSuccess: () => {
      setShowCreateBoard(false)
      setNewBoardName('')
      setNewBoardDescription('')
      queryClient.invalidateQueries({ queryKey: ['boards'] })
    },
  })

  const updateBoardMutation = useMutation({
    mutationFn: (board: BoardType) => boardsService.updateBoard(board.id, { name: board.name, description: board.description }),
    onSuccess: () => {
      setEditingBoard(null)
      setEditBoardName('')
      queryClient.invalidateQueries({ queryKey: ['boards'] })
    },
  })

  const deleteBoardMutation = useMutation({
    mutationFn: (boardId: number) => boardsService.deleteBoard(boardId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['boards'] })
    },
  })

  const handleCreateBoard = (e: React.FormEvent) => {
    e.preventDefault()
    if (newBoardName.trim()) {
      createBoardMutation.mutate({ name: newBoardName.trim(), description: newBoardDescription.trim() })
    }
  }

  const handleEditBoard = (board: BoardType) => {
    setEditingBoard(board)
    setEditBoardName(board.name)
  }

  const handleEditBoardSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (editingBoard && editBoardName.trim() && editBoardName !== editingBoard.name) {
      updateBoardMutation.mutate({ ...editingBoard, name: editBoardName.trim() })
    }
  }

  const handleDeleteBoard = (boardId: number) => {
    if (window.confirm('Are you sure you want to delete this board? This cannot be undone.')) {
      deleteBoardMutation.mutate(boardId)
    }
  }

  const handleDuplicateBoard = async (board: BoardType) => {
    try {
      const duplicated = await boardsService.duplicateBoard(board.id)
      navigate(`/board/${duplicated.id}`)
    } catch (err) {
      console.error('Failed to duplicate board:', err)
    }
  }

  const boardActions = (board: BoardType) => [
    { value: 'edit', label: 'Rename', icon: <Pen className="h-4 w-4" /> },
    { value: 'duplicate', label: 'Duplicate', icon: <Copy className="h-4 w-4" /> },
    { value: 'members', label: 'Manage members', icon: <Users className="h-4 w-4" /> },
    board.owner.id === user?.id && { value: 'delete', label: 'Delete', icon: <Trash2 className="h-4 w-4 text-red-600" /> },
  ].filter(Boolean) as Array<{ value: string; label: string; icon: React.ReactNode }>

  const handleActionSelect = (value: string, board: BoardType) => {
    switch (value) {
      case 'edit':
        handleEditBoard(board)
        break
      case 'duplicate':
        handleDuplicateBoard(board)
        break
      case 'members':
        // TODO: Open members modal
        console.log('Manage members for board', board.id)
        break
      case 'delete':
        handleDeleteBoard(board.id)
        break
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-8">
              <Link to="/dashboard" className="text-2xl font-bold text-slate-900">
                TeamBoard
              </Link>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Avatar name={user?.username} size="sm" />
                <span className="text-sm font-medium text-slate-700 hidden sm:block">{user?.username}</span>
              </div>
              <Button variant="ghost" size="sm" onClick={() => logout()}>
                <LogOut className="h-4 w-4 mr-1" />
                <span className="hidden sm:inline">Sign out</span>
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-semibold text-slate-900">Your Boards</h1>
          <Button onClick={() => setShowCreateBoard(true)}>
            <Plus className="h-5 w-5 mr-2" />
            New Board
          </Button>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="bg-white rounded-xl border border-slate-200 p-6 animate-pulse">
                <div className="h-6 bg-slate-200 rounded w-3/4 mb-4" />
                <div className="h-4 bg-slate-200 rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="text-center py-12 text-red-600">
            Failed to load boards
          </div>
        ) : boards?.length === 0 ? (
          <div className="text-center py-16">
            <div className="mx-auto w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-4">
              <Plus className="h-8 w-8 text-slate-400" />
            </div>
            <h2 className="text-xl font-semibold text-slate-900 mb-2">No boards yet</h2>
            <p className="text-slate-500 mb-6 max-w-md mx-auto">
              Create your first board to start organizing your work with your team.
            </p>
            <Button onClick={() => setShowCreateBoard(true)} size="lg">
              <Plus className="h-5 w-5 mr-2" />
              Create your first board
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {(boards ?? []).map((board) => (
              <Link
                key={board.id}
                to={`/board/${board.id}`}
                className="group bg-white rounded-xl border border-slate-200 p-6 hover:border-primary-300 hover:shadow-md transition-all duration-200"
              >
                <div className="flex items-start justify-between mb-3">
                  <h3 className="font-semibold text-slate-900 group-hover:text-primary-600 transition-colors truncate pr-2">
                    {board.name}
                  </h3>
                  <Dropdown
                    trigger={<MoreVertical className="h-5 w-5 text-slate-400 hover:text-slate-600 p-1 rounded hover:bg-slate-100 group-hover:opacity-100 opacity-0 transition-opacity" />}
                    options={boardActions(board)}
                    onSelect={(value) => handleActionSelect(value, board)}
                  />
                </div>

                {board.description && (
                  <p className="text-sm text-slate-500 line-clamp-2 mb-4">{board.description}</p>
                )}

                <div className="flex items-center gap-2">
                  <Avatar name={board.owner.username} src={board.owner.avatar_url} size="xs" />
                  <span className="text-xs text-slate-500">{board.owner.username}</span>
                </div>

                <div className="mt-4 flex items-center gap-2 text-xs text-slate-400">
                  <span>Updated</span>
                  <span>{new Date(board.updated_at).toLocaleDateString()}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>

      {/* Create Board Modal */}
      <Modal
        isOpen={showCreateBoard}
        onClose={() => {
          setShowCreateBoard(false)
          setNewBoardName('')
          setNewBoardDescription('')
        }}
        title="Create New Board"
        size="md"
      >
        <form onSubmit={handleCreateBoard} className="space-y-4">
          <Input
            label="Board name"
            value={newBoardName}
            onChange={(e) => setNewBoardName(e.target.value)}
            placeholder="e.g., Project Alpha, Sprint Board"
            required
            autoFocus
          />
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Description (optional)</label>
            <textarea
              value={newBoardDescription}
              onChange={(e) => setNewBoardDescription(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent min-h-[80px] resize-y"
              placeholder="Add a description for your board..."
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" type="button" onClick={() => setShowCreateBoard(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createBoardMutation.isPending}>
              Create Board
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Board Modal */}
      {editingBoard && (
        <Modal
          isOpen={true}
          onClose={() => {
            setEditingBoard(null)
            setEditBoardName('')
          }}
          title="Rename Board"
          size="sm"
        >
          <form onSubmit={handleEditBoardSubmit} className="space-y-4">
            <Input
              label="Board name"
              value={editBoardName}
              onChange={(e) => setEditBoardName(e.target.value)}
              required
              autoFocus
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" type="button" onClick={() => setEditingBoard(null)}>
                Cancel
              </Button>
              <Button type="submit" loading={updateBoardMutation.isPending}>
                Save
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}