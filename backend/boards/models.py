from django.conf import settings
from django.db import models
from django.utils import timezone


class Board(models.Model):
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='owned_boards'
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-updated_at']
        indexes = [
            models.Index(fields=['owner', '-updated_at']),
        ]

    def __str__(self):
        return self.name


class BoardMember(models.Model):
    class Role(models.TextChoices):
        OWNER = 'owner', 'Owner'
        EDITOR = 'editor', 'Editor'
        VIEWER = 'viewer', 'Viewer'

    board = models.ForeignKey(Board, on_delete=models.CASCADE, related_name='memberships')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='board_memberships')
    role = models.CharField(max_length=10, choices=Role.choices, default=Role.VIEWER)
    joined_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ['board', 'user']
        indexes = [
            models.Index(fields=['user', 'role']),
        ]

    def __str__(self):
        return f'{self.user} - {self.board} ({self.role})'


class Column(models.Model):
    board = models.ForeignKey(Board, on_delete=models.CASCADE, related_name='columns')
    name = models.CharField(max_length=100)
    order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['order']
        unique_together = ['board', 'order']
        indexes = [
            models.Index(fields=['board', 'order']),
        ]

    def __str__(self):
        return f'{self.board.name} - {self.name}'


class Card(models.Model):
    column = models.ForeignKey(Column, on_delete=models.CASCADE, related_name='cards')
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    order = models.PositiveIntegerField(default=0)
    assignee = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='assigned_cards'
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='created_cards'
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['order']
        unique_together = ['column', 'order']
        indexes = [
            models.Index(fields=['column', 'order']),
            models.Index(fields=['assignee']),
        ]

    def __str__(self):
        return self.title


class Presence(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='presences'
    )
    board = models.ForeignKey(Board, on_delete=models.CASCADE, related_name='presences')
    column = models.ForeignKey(
        Column,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='presences'
    )
    card = models.ForeignKey(
        Card,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='presences'
    )
    last_seen = models.DateTimeField(auto_now=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        unique_together = ['user', 'board']
        indexes = [
            models.Index(fields=['board', 'is_active']),
        ]

    def __str__(self):
        return f'{self.user} on {self.board}'

    @classmethod
    def update_presence(cls, user, board, column=None, card=None):
        presence, _ = cls.objects.update_or_create(
            user=user,
            board=board,
            defaults={
                'column': column,
                'card': card,
                'last_seen': timezone.now(),
                'is_active': True,
            }
        )
        return presence

    @classmethod
    def deactivate_stale(cls, threshold_seconds=60):
        cutoff = timezone.now() - timezone.timedelta(seconds=threshold_seconds)
        return cls.objects.filter(last_seen__lt=cutoff, is_active=True).update(is_active=False)