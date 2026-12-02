from rest_framework import permissions
from .models import Board, BoardMember


class IsBoardMember(permissions.BasePermission):
    message = 'You must be a member of this board.'

    def has_permission(self, request, view):
        board_id = view.kwargs.get('board_id') or view.kwargs.get('pk')
        # For board list/create, just check authentication - membership filtering done in queryset
        if not board_id:
            return request.user and request.user.is_authenticated
        return BoardMember.objects.filter(
            board_id=board_id,
            user=request.user
        ).exists() or Board.objects.filter(id=board_id, owner=request.user).exists()


class IsBoardEditor(permissions.BasePermission):
    message = 'You must be an editor or owner of this board.'

    def has_permission(self, request, view):
        board_id = view.kwargs.get('board_id') or view.kwargs.get('pk')
        # For board creation, just check authentication
        if not board_id:
            return request.user and request.user.is_authenticated
        if Board.objects.filter(id=board_id, owner=request.user).exists():
            return True
        try:
            membership = BoardMember.objects.get(board_id=board_id, user=request.user)
            return membership.role in [BoardMember.Role.OWNER, BoardMember.Role.EDITOR]
        except BoardMember.DoesNotExist:
            return False


class IsBoardOwner(permissions.BasePermission):
    message = 'You must be the owner of this board.'

    def has_permission(self, request, view):
        board_id = view.kwargs.get('board_id') or view.kwargs.get('pk')
        if not board_id:
            return False
        return Board.objects.filter(id=board_id, owner=request.user).exists()


class IsCardEditor(permissions.BasePermission):
    message = 'You must be an editor or owner of the board containing this card.'

    def has_permission(self, request, view):
        card_id = view.kwargs.get('pk') or view.kwargs.get('card_id')
        if not card_id:
            return False
        try:
            from .models import Card
            card = Card.objects.select_related('column__board').get(id=card_id)
            board = card.column.board
        except Card.DoesNotExist:
            return False

        if board.owner == request.user:
            return True
        try:
            membership = BoardMember.objects.get(board=board, user=request.user)
            return membership.role in [BoardMember.Role.OWNER, BoardMember.Role.EDITOR]
        except BoardMember.DoesNotExist:
            return False


class IsColumnEditor(permissions.BasePermission):
    message = 'You must be an editor or owner of the board containing this column.'

    def has_permission(self, request, view):
        column_id = view.kwargs.get('pk') or view.kwargs.get('column_id')
        if not column_id:
            return False
        try:
            from .models import Column
            column = Column.objects.select_related('board').get(id=column_id)
            board = column.board
        except Column.DoesNotExist:
            return False

        if board.owner == request.user:
            return True
        try:
            membership = BoardMember.objects.get(board=board, user=request.user)
            return membership.role in [BoardMember.Role.OWNER, BoardMember.Role.EDITOR]
        except BoardMember.DoesNotExist:
            return False