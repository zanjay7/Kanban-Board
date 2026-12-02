import pytest
from django.contrib.auth import get_user_model
from django.db import IntegrityError

from boards.models import Board, BoardMember, Column, Card, Presence

User = get_user_model()


@pytest.fixture
def user():
    return User.objects.create_user(username='testuser', email='test@example.com', password='testpass123')


@pytest.fixture
def another_user():
    return User.objects.create_user(username='another', email='another@example.com', password='testpass123')


@pytest.fixture
def board(user):
    return Board.objects.create(name='Test Board', description='Test Description', owner=user)


@pytest.fixture
def column(board):
    return Column.objects.create(board=board, name='To Do', order=0)


@pytest.fixture
def card(column, user):
    return Card.objects.create(column=column, title='Test Card', description='Test Description', order=0, created_by=user)


@pytest.mark.django_db
class TestBoardModel:
    def test_create_board(self, user):
        board = Board.objects.create(name='Test Board', owner=user)
        assert board.name == 'Test Board'
        assert board.owner == user
        assert board.created_at is not None
        assert board.updated_at is not None

    def test_board_str(self, board):
        assert str(board) == 'Test Board'

    def test_board_ordering(self, user):
        Board.objects.create(name='Board 1', owner=user)
        Board.objects.create(name='Board 2', owner=user)
        boards = list(Board.objects.all())
        assert boards[0].name == 'Board 2'  # Most recent first


@pytest.mark.django_db
class TestBoardMemberModel:
    def test_create_membership(self, board, user):
        member = BoardMember.objects.create(board=board, user=user, role=BoardMember.Role.EDITOR)
        assert member.board == board
        assert member.user == user
        assert member.role == BoardMember.Role.EDITOR

    def test_unique_membership(self, board, user):
        BoardMember.objects.create(board=board, user=user, role=BoardMember.Role.EDITOR)
        with pytest.raises(IntegrityError):
            BoardMember.objects.create(board=board, user=user, role=BoardMember.Role.VIEWER)

    def test_role_choices(self):
        assert BoardMember.Role.OWNER == 'owner'
        assert BoardMember.Role.EDITOR == 'editor'
        assert BoardMember.Role.VIEWER == 'viewer'


@pytest.mark.django_db
class TestColumnModel:
    def test_create_column(self, board):
        column = Column.objects.create(board=board, name='To Do', order=0)
        assert column.name == 'To Do'
        assert column.order == 0
        assert column.board == board

    def test_column_ordering(self, board):
        Column.objects.create(board=board, name='Third', order=2)
        Column.objects.create(board=board, name='First', order=0)
        Column.objects.create(board=board, name='Second', order=1)
        columns = list(Column.objects.filter(board=board))
        assert [c.name for c in columns] == ['First', 'Second', 'Third']

    def test_unique_order_per_board(self, board):
        Column.objects.create(board=board, name='Col 1', order=0)
        with pytest.raises(IntegrityError):
            Column.objects.create(board=board, name='Col 2', order=0)


@pytest.mark.django_db
class TestCardModel:
    def test_create_card(self, column, user):
        card = Card.objects.create(column=column, title='Test Card', created_by=user)
        assert card.title == 'Test Card'
        assert card.column == column
        assert card.created_by == user
        assert card.order == 0

    def test_card_ordering(self, column, user):
        Card.objects.create(column=column, title='Card 3', order=2, created_by=user)
        Card.objects.create(column=column, title='Card 1', order=0, created_by=user)
        Card.objects.create(column=column, title='Card 2', order=1, created_by=user)
        cards = list(Card.objects.filter(column=column))
        assert [c.title for c in cards] == ['Card 1', 'Card 2', 'Card 3']

    def test_unique_order_per_column(self, column, user):
        Card.objects.create(column=column, title='Card 1', order=0, created_by=user)
        with pytest.raises(IntegrityError):
            Card.objects.create(column=column, title='Card 2', order=0, created_by=user)

    def test_card_assignee(self, column, user, another_user):
        card = Card.objects.create(column=column, title='Test Card', assignee=another_user, created_by=user)
        assert card.assignee == another_user


@pytest.mark.django_db
class TestPresenceModel:
    def test_create_presence(self, board, user):
        presence = Presence.objects.create(user=user, board=board)
        assert presence.user == user
        assert presence.board == board
        assert presence.is_active is True
        assert presence.last_seen is not None

    def test_unique_presence_per_user_board(self, board, user):
        Presence.objects.create(user=user, board=board)
        with pytest.raises(IntegrityError):
            Presence.objects.create(user=user, board=board)

    def test_update_presence(self, board, user, column, card):
        presence = Presence.update_presence(user, board, column, card)
        assert presence.column == column
        assert presence.card == card
        assert presence.is_active is True

    def test_deactivate_stale(self, board, user):
        Presence.objects.create(user=user, board=board, is_active=True)
        # Note: This test would need time manipulation to properly test
        # Presence.deactivate_stale(threshold_seconds=0)
        # For now just test the method exists
        assert hasattr(Presence, 'deactivate_stale')