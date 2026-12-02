import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from rest_framework import status

from boards.models import Board, BoardMember, Column, Card, Presence

User = get_user_model()


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def user():
    return User.objects.create_user(username='testuser', email='test@example.com', password='testpass123')


@pytest.fixture
def another_user():
    return User.objects.create_user(username='another', email='another@example.com', password='testpass123')


@pytest.fixture
def third_user():
    return User.objects.create_user(username='third', email='third@example.com', password='testpass123')


@pytest.fixture
def board(user):
    board = Board.objects.create(name='Test Board', description='Test Description', owner=user)
    BoardMember.objects.create(board=board, user=user, role=BoardMember.Role.OWNER)
    return board


@pytest.fixture
def column(board):
    return Column.objects.create(board=board, name='To Do', order=0)


@pytest.fixture
def card(column, user):
    return Card.objects.create(column=column, title='Test Card', description='Test Description', order=0, created_by=user)


@pytest.mark.django_db
class TestBoardViewSet:
    def test_list_boards_authenticated(self, api_client, user, board):
        api_client.force_authenticate(user=user)
        response = api_client.get('/api/boards/')
        assert response.status_code == status.HTTP_200_OK
        assert len(response.data['results']) == 1
        assert response.data['results'][0]['name'] == 'Test Board'

    def test_list_boards_unauthenticated(self, api_client):
        response = api_client.get('/api/boards/')
        assert response.status_code == status.HTTP_401_UNAUTHORIZED

    def test_create_board(self, api_client, user):
        api_client.force_authenticate(user=user)
        response = api_client.post('/api/boards/', {'name': 'New Board', 'description': 'New Description'})
        assert response.status_code == status.HTTP_201_CREATED
        assert response.data['name'] == 'New Board'
        assert Board.objects.filter(name='New Board', owner=user).exists()
        # Check membership created
        membership = BoardMember.objects.get(board__name='New Board', user=user)
        assert membership.role == BoardMember.Role.OWNER

    def test_retrieve_board(self, api_client, user, board):
        api_client.force_authenticate(user=user)
        response = api_client.get(f'/api/boards/{board.id}/')
        assert response.status_code == status.HTTP_200_OK
        assert response.data['name'] == 'Test Board'
        assert 'columns' in response.data
        assert 'memberships' in response.data

    def test_retrieve_board_non_member(self, api_client, another_user, board):
        api_client.force_authenticate(user=another_user)
        response = api_client.get(f'/api/boards/{board.id}/')
        assert response.status_code == status.HTTP_403_FORBIDDEN

    def test_update_board_owner(self, api_client, user, board):
        api_client.force_authenticate(user=user)
        response = api_client.patch(f'/api/boards/{board.id}/', {'name': 'Updated Board'})
        assert response.status_code == status.HTTP_200_OK
        assert response.data['name'] == 'Updated Board'

    def test_update_board_editor(self, api_client, user, another_user, board):
        BoardMember.objects.create(board=board, user=another_user, role=BoardMember.Role.EDITOR)
        api_client.force_authenticate(user=another_user)
        response = api_client.patch(f'/api/boards/{board.id}/', {'name': 'Updated by Editor'})
        assert response.status_code == status.HTTP_200_OK

    def test_update_board_viewer_forbidden(self, api_client, user, another_user, board):
        BoardMember.objects.create(board=board, user=another_user, role=BoardMember.Role.VIEWER)
        api_client.force_authenticate(user=another_user)
        response = api_client.patch(f'/api/boards/{board.id}/', {'name': 'Updated by Viewer'})
        assert response.status_code == status.HTTP_403_FORBIDDEN

    def test_delete_board_owner(self, api_client, user, board):
        api_client.force_authenticate(user=user)
        response = api_client.delete(f'/api/boards/{board.id}/')
        assert response.status_code == status.HTTP_204_NO_CONTENT
        assert not Board.objects.filter(id=board.id).exists()

    def test_delete_board_editor_forbidden(self, api_client, user, another_user, board):
        BoardMember.objects.create(board=board, user=another_user, role=BoardMember.Role.EDITOR)
        api_client.force_authenticate(user=another_user)
        response = api_client.delete(f'/api/boards/{board.id}/')
        assert response.status_code == status.HTTP_403_FORBIDDEN

    def test_duplicate_board(self, api_client, user, board, column, card):
        api_client.force_authenticate(user=user)
        response = api_client.post(f'/api/boards/{board.id}/duplicate/')
        assert response.status_code == status.HTTP_201_CREATED
        assert response.data['name'] == 'Test Board (Copy)'
        new_board = Board.objects.get(name='Test Board (Copy)')
        assert new_board.owner == user
        assert new_board.columns.count() == 1
        assert new_board.columns.first().cards.count() == 1


@pytest.mark.django_db
class TestBoardMemberViewSet:
    def test_list_members(self, api_client, user, board):
        api_client.force_authenticate(user=user)
        response = api_client.get(f'/api/boards/{board.id}/members/')
        assert response.status_code == status.HTTP_200_OK
        assert len(response.data['results']) == 1
        assert response.data['results'][0]['user']['id'] == user.id

    def test_add_member_owner(self, api_client, user, another_user, board):
        api_client.force_authenticate(user=user)
        response = api_client.post(f'/api/boards/{board.id}/members/', {'user_id': another_user.id, 'role': 'editor'})
        assert response.status_code == status.HTTP_201_CREATED
        assert response.data['role'] == 'editor'
        assert BoardMember.objects.filter(board=board, user=another_user).exists()

    def test_add_member_non_owner_forbidden(self, api_client, user, another_user, board, third_user):
        BoardMember.objects.create(board=board, user=another_user, role=BoardMember.Role.EDITOR)
        api_client.force_authenticate(user=another_user)
        response = api_client.post(f'/api/boards/{board.id}/members/', {'user_id': third_user.id, 'role': 'viewer'})
        assert response.status_code == status.HTTP_403_FORBIDDEN

    def test_update_member_role(self, api_client, user, another_user, board):
        BoardMember.objects.create(board=board, user=another_user, role=BoardMember.Role.VIEWER)
        api_client.force_authenticate(user=user)
        response = api_client.patch(f'/api/boards/{board.id}/members/{another_user.id}/', {'role': 'editor'})
        assert response.status_code == status.HTTP_200_OK
        assert response.data['role'] == 'editor'

    def test_remove_member(self, api_client, user, another_user, board):
        BoardMember.objects.create(board=board, user=another_user, role=BoardMember.Role.EDITOR)
        api_client.force_authenticate(user=user)
        response = api_client.delete(f'/api/boards/{board.id}/members/{another_user.id}/')
        assert response.status_code == status.HTTP_204_NO_CONTENT


@pytest.mark.django_db
class TestColumnViewSet:
    def test_list_columns(self, api_client, user, board, column):
        api_client.force_authenticate(user=user)
        response = api_client.get(f'/api/boards/{board.id}/columns/')
        assert response.status_code == status.HTTP_200_OK
        assert len(response.data['results']) == 1
        assert response.data['results'][0]['name'] == 'To Do'

    def test_create_column(self, api_client, user, board):
        api_client.force_authenticate(user=user)
        response = api_client.post(f'/api/boards/{board.id}/columns/', {'name': 'In Progress'})
        assert response.status_code == status.HTTP_201_CREATED
        assert response.data['name'] == 'In Progress'
        assert response.data['order'] == 0  # First column on empty board gets order=0

    def test_create_column_viewer_forbidden(self, api_client, user, another_user, board):
        BoardMember.objects.create(board=board, user=another_user, role=BoardMember.Role.VIEWER)
        api_client.force_authenticate(user=another_user)
        response = api_client.post(f'/api/boards/{board.id}/columns/', {'name': 'In Progress'})
        assert response.status_code == status.HTTP_403_FORBIDDEN

    def test_update_column(self, api_client, user, board, column):
        api_client.force_authenticate(user=user)
        response = api_client.patch(f'/api/boards/{board.id}/columns/{column.id}/', {'name': 'Done'})
        assert response.status_code == status.HTTP_200_OK
        assert response.data['name'] == 'Done'

    def test_delete_column(self, api_client, user, board, column):
        api_client.force_authenticate(user=user)
        response = api_client.delete(f'/api/boards/{board.id}/columns/{column.id}/')
        assert response.status_code == status.HTTP_204_NO_CONTENT
        assert not Column.objects.filter(id=column.id).exists()

    def test_reorder_columns(self, api_client, user, board):
        # Create fresh columns for this test (no fixture column)
        col1 = Column.objects.create(board=board, name='Col 1', order=0)
        col2 = Column.objects.create(board=board, name='Col 2', order=1)
        col3 = Column.objects.create(board=board, name='Col 3', order=2)
        api_client.force_authenticate(user=user)
        response = api_client.post(f'/api/boards/{board.id}/columns/reorder/', {
            'column_orders': [
                {'id': col3.id, 'order': 0},
                {'id': col1.id, 'order': 1},
                {'id': col2.id, 'order': 2},
            ]
        }, format='json')
        assert response.status_code == status.HTTP_200_OK
        col1.refresh_from_db()
        col2.refresh_from_db()
        col3.refresh_from_db()
        assert col3.order == 0
        assert col1.order == 1
        assert col2.order == 2


@pytest.mark.django_db
class TestCardViewSet:
    def test_list_cards(self, api_client, user, board, column, card):
        api_client.force_authenticate(user=user)
        response = api_client.get(f'/api/boards/{board.id}/columns/{column.id}/cards/')
        assert response.status_code == status.HTTP_200_OK
        assert len(response.data['results']) == 1
        assert response.data['results'][0]['title'] == 'Test Card'

    def test_create_card(self, api_client, user, board, column, card):
        api_client.force_authenticate(user=user)
        response = api_client.post(f'/api/boards/{board.id}/columns/{column.id}/cards/', {
            'title': 'New Card',
            'description': 'New Description'
        }, format='json')
        assert response.status_code == status.HTTP_201_CREATED
        assert response.data['title'] == 'New Card'
        assert response.data['order'] == 1  # Auto-assigned after existing card with order=0 (from fixture)

    def test_create_card_viewer_forbidden(self, api_client, user, another_user, board, column):
        BoardMember.objects.create(board=board, user=another_user, role=BoardMember.Role.VIEWER)
        api_client.force_authenticate(user=another_user)
        response = api_client.post(f'/api/boards/{board.id}/columns/{column.id}/cards/', {'title': 'New Card'})
        assert response.status_code == status.HTTP_403_FORBIDDEN

    def test_retrieve_card(self, api_client, user, board, column, card):
        api_client.force_authenticate(user=user)
        response = api_client.get(f'/api/boards/{board.id}/columns/{column.id}/cards/{card.id}/')
        assert response.status_code == status.HTTP_200_OK
        assert response.data['title'] == 'Test Card'

    def test_update_card(self, api_client, user, board, column, card):
        api_client.force_authenticate(user=user)
        response = api_client.patch(f'/api/boards/{board.id}/columns/{column.id}/cards/{card.id}/', {
            'title': 'Updated Card',
            'description': 'Updated Description'
        })
        assert response.status_code == status.HTTP_200_OK
        assert response.data['title'] == 'Updated Card'

    def test_delete_card(self, api_client, user, board, column, card):
        api_client.force_authenticate(user=user)
        response = api_client.delete(f'/api/boards/{board.id}/columns/{column.id}/cards/{card.id}/')
        assert response.status_code == status.HTTP_204_NO_CONTENT
        assert not Card.objects.filter(id=card.id).exists()

    def test_move_card_same_column(self, api_client, user, board, column, card):
        # Create a second card in the same column
        card2 = Card.objects.create(column=column, title='Card 2', order=1, created_by=user)
        api_client.force_authenticate(user=user)
        # Move card2 from order 1 to order 0
        response = api_client.post(f'/api/boards/{board.id}/columns/{column.id}/cards/{card2.id}/move/', {
            'to_column_id': column.id,
            'new_order': 0
        }, format='json')
        assert response.status_code == status.HTTP_200_OK
        card2.refresh_from_db()
        card.refresh_from_db()
        assert card2.order == 0
        assert card.order == 1  # Card at order 0 shifted down to 1

    def test_move_card_different_column(self, api_client, user, board, column, card):
        column2 = Column.objects.create(board=board, name='In Progress', order=1)
        api_client.force_authenticate(user=user)
        response = api_client.post(f'/api/boards/{board.id}/columns/{column.id}/cards/{card.id}/move/', {
            'to_column_id': column2.id,
            'new_order': 0
        })
        assert response.status_code == status.HTTP_200_OK
        card.refresh_from_db()
        assert card.column == column2
        assert card.order == 0


@pytest.mark.django_db
class TestPresenceViewSet:
    def test_list_presence(self, api_client, user, board):
        api_client.force_authenticate(user=user)
        Presence.objects.create(user=user, board=board, is_active=True)
        response = api_client.get(f'/api/boards/{board.id}/presence/')
        assert response.status_code == status.HTTP_200_OK
        assert len(response.data['results']) == 1
        assert response.data['results'][0]['user']['id'] == user.id