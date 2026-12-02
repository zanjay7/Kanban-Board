import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from rest_framework import status

User = get_user_model()


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def user():
    return User.objects.create_user(username='testuser', email='test@example.com', password='testpass123')


@pytest.mark.django_db
class TestRegister:
    def test_register_success(self, api_client):
        response = api_client.post('/api/auth/register/', {
            'username': 'newuser',
            'email': 'new@example.com',
            'password': 'newpass123',
            'password_confirm': 'newpass123',
        })
        assert response.status_code == status.HTTP_201_CREATED
        assert 'id' in response.data
        assert response.data['email'] == 'new@example.com'
        assert User.objects.filter(email='new@example.com').exists()

    def test_register_password_mismatch(self, api_client):
        response = api_client.post('/api/auth/register/', {
            'username': 'newuser',
            'email': 'new@example.com',
            'password': 'newpass123',
            'password_confirm': 'different',
        })
        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert 'password_confirm' in response.data

    def test_register_duplicate_email(self, api_client, user):
        response = api_client.post('/api/auth/register/', {
            'username': 'another',
            'email': user.email,
            'password': 'newpass123',
            'password_confirm': 'newpass123',
        })
        assert response.status_code == status.HTTP_400_BAD_REQUEST


@pytest.mark.django_db
class TestLogin:
    def test_login_success(self, api_client, user):
        response = api_client.post('/api/auth/login/', {
            'email': user.email,
            'password': 'testpass123',
        })
        assert response.status_code == status.HTTP_200_OK
        assert 'access' in response.data
        assert 'refresh' in response.data
        assert 'user' in response.data

    def test_login_invalid_credentials(self, api_client, user):
        response = api_client.post('/api/auth/login/', {
            'email': user.email,
            'password': 'wrongpass',
        })
        assert response.status_code == status.HTTP_401_UNAUTHORIZED


@pytest.mark.django_db
class TestTokenRefresh:
    def test_refresh_success(self, api_client, user):
        login_response = api_client.post('/api/auth/login/', {
            'email': user.email,
            'password': 'testpass123',
        })
        refresh_token = login_response.data['refresh']
        response = api_client.post('/api/auth/token/refresh/', {'refresh': refresh_token})
        assert response.status_code == status.HTTP_200_OK
        assert 'access' in response.data

    def test_refresh_invalid_token(self, api_client):
        response = api_client.post('/api/auth/token/refresh/', {'refresh': 'invalid'})
        assert response.status_code == status.HTTP_401_UNAUTHORIZED


@pytest.mark.django_db
class TestUserMe:
    def test_get_me_authenticated(self, api_client, user):
        api_client.force_authenticate(user=user)
        response = api_client.get('/api/auth/users/me/')
        assert response.status_code == status.HTTP_200_OK
        assert response.data['email'] == user.email

    def test_get_me_unauthenticated(self, api_client):
        response = api_client.get('/api/auth/users/me/')
        assert response.status_code == status.HTTP_401_UNAUTHORIZED

    def test_patch_me(self, api_client, user):
        api_client.force_authenticate(user=user)
        response = api_client.patch('/api/auth/users/me/', {'username': 'updated'})
        assert response.status_code == status.HTTP_200_OK
        assert response.data['username'] == 'updated'