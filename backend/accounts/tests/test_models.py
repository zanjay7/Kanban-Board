import pytest
from django.contrib.auth import get_user_model
from django.db import IntegrityError

User = get_user_model()


@pytest.mark.django_db
class TestUserModel:
    def test_create_user(self):
        user = User.objects.create_user(username='testuser', email='test@example.com', password='testpass123')
        assert user.username == 'testuser'
        assert user.email == 'test@example.com'
        assert user.check_password('testpass123')
        assert user.created_at is not None
        assert user.updated_at is not None

    def test_create_user_email_unique(self):
        User.objects.create_user(username='user1', email='test@example.com', password='testpass123')
        with pytest.raises(IntegrityError):
            User.objects.create_user(username='user2', email='test@example.com', password='testpass123')

    def test_create_superuser(self):
        user = User.objects.create_superuser(username='admin', email='admin@example.com', password='adminpass123')
        assert user.is_staff is True
        assert user.is_superuser is True

    def test_get_full_name(self):
        user = User.objects.create_user(username='john', email='john@example.com', password='testpass123')
        assert user.get_full_name() == 'john'

    def test_get_short_name(self):
        user = User.objects.create_user(username='john_doe', email='john@example.com', password='testpass123')
        assert user.get_short_name() == 'john_doe'