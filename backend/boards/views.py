from rest_framework import viewsets, status, filters
from rest_framework.decorators import action
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend
from django.db import models
from django.db.models import Prefetch, Q

from .models import Board, BoardMember, Column, Card, Presence
from .serializers import (
    BoardListSerializer, BoardDetailSerializer, BoardCreateUpdateSerializer,
    BoardMemberSerializer, ColumnSerializer, ColumnReorderSerializer,
    CardSerializer, CardMoveSerializer, PresenceSerializer
)
from .permissions import IsBoardMember, IsBoardEditor, IsBoardOwner


class BoardViewSet(viewsets.ModelViewSet):
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    ordering_fields = ['created_at', 'updated_at', 'name']
    ordering = ['-updated_at']

    def get_queryset(self):
        user = self.request.user
        return Board.objects.filter(
            models.Q(owner=user) | models.Q(memberships__user=user)
        ).distinct().select_related('owner').prefetch_related(
            'memberships__user',
            Prefetch('columns', queryset=Column.objects.prefetch_related('cards').order_by('order'))
        )

    def get_serializer_class(self):
        if self.action == 'list':
            return BoardListSerializer
        if self.action in ['create', 'update', 'partial_update']:
            return BoardCreateUpdateSerializer
        return BoardDetailSerializer

    def get_permissions(self):
        if self.action in ['create', 'list']:
            return [IsBoardMember()]  # Actually just IsAuthenticated, but we'll filter in get_queryset
        if self.action in ['update', 'partial_update']:
            return [IsBoardEditor()]
        if self.action == 'destroy':
            return [IsBoardOwner()]
        return [IsBoardMember()]

    def perform_create(self, serializer):
        # BoardCreateUpdateSerializer.create already creates the membership
        serializer.save(owner=self.request.user)

    @action(detail=True, methods=['post'], permission_classes=[IsBoardEditor])
    def duplicate(self, request, pk=None):
        board = self.get_object()
        new_board = Board.objects.create(
            name=f'{board.name} (Copy)',
            description=board.description,
            owner=request.user
        )
        BoardMember.objects.create(board=new_board, user=request.user, role=BoardMember.Role.OWNER)

        # Copy columns and cards
        column_map = {}
        for column in board.columns.all().order_by('order'):
            new_column = Column.objects.create(
                board=new_board,
                name=column.name,
                order=column.order
            )
            column_map[column.id] = new_column
            for card in column.cards.all().order_by('order'):
                Card.objects.create(
                    column=new_column,
                    title=card.title,
                    description=card.description,
                    order=card.order,
                    created_by=request.user
                )

        serializer = BoardDetailSerializer(new_board, context={'request': request})
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class BoardMemberViewSet(viewsets.ModelViewSet):
    serializer_class = BoardMemberSerializer
    permission_classes = [IsBoardMember]
    http_method_names = ['get', 'post', 'patch', 'delete']
    lookup_field = 'user__id'  # Look up membership by user's ID

    def get_queryset(self):
        board_id = self.kwargs['board_id']
        return BoardMember.objects.filter(board_id=board_id).select_related('user').order_by('user__id')

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [IsBoardOwner()]
        return [IsBoardMember()]

    def perform_create(self, serializer):
        board_id = self.kwargs['board_id']
        serializer.save(board_id=board_id)


class ColumnViewSet(viewsets.ModelViewSet):
    serializer_class = ColumnSerializer
    permission_classes = [IsBoardMember]
    http_method_names = ['get', 'post', 'patch', 'delete']

    def get_queryset(self):
        board_id = self.kwargs['board_id']
        return Column.objects.filter(board_id=board_id).prefetch_related(
            Prefetch('cards', queryset=Card.objects.order_by('order'))
        ).order_by('order')

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy', 'reorder']:
            return [IsBoardEditor()]
        return [IsBoardMember()]

    def perform_create(self, serializer):
        board_id = self.kwargs['board_id']
        max_order = Column.objects.filter(board_id=board_id).aggregate(
            max_order=models.Max('order')
        )['max_order'] or -1
        serializer.save(board_id=board_id, order=max_order + 1)

    @action(detail=False, methods=['post'], permission_classes=[IsBoardEditor])
    def reorder(self, request, board_id=None):
        serializer = ColumnReorderSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        column_orders = serializer.validated_data['column_orders']

        columns = Column.objects.filter(board_id=board_id, id__in=[co['id'] for co in column_orders])
        column_map = {c.id: c for c in columns}

        # Update to large offset to avoid UNIQUE constraint conflicts during reorder
        offset = 10000
        for co in column_orders:
            if co['id'] in column_map:
                column_map[co['id']].order = offset + co['order']
        for column in columns:
            column.save(update_fields=['order'])

        # Now set to final orders
        for co in column_orders:
            if co['id'] in column_map:
                column_map[co['id']].order = co['order']
        for column in columns:
            column.save(update_fields=['order'])

        return Response(ColumnSerializer(columns, many=True).data)


class CardViewSet(viewsets.ModelViewSet):
    serializer_class = CardSerializer
    permission_classes = [IsBoardMember]
    http_method_names = ['get', 'post', 'patch', 'delete']

    def get_queryset(self):
        board_id = self.kwargs.get('board_id')
        column_id = self.kwargs.get('column_id')
        if column_id:
            return Card.objects.filter(column_id=column_id).select_related('assignee', 'created_by').order_by('order')
        return Card.objects.filter(column__board_id=board_id).select_related('assignee', 'created_by', 'column').order_by('column__order', 'order')

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy', 'move']:
            return [IsBoardEditor()]
        return [IsBoardMember()]

    def perform_create(self, serializer):
        column_id = self.kwargs.get('column_id')
        result = Card.objects.filter(column_id=column_id).aggregate(max_order=models.Max('order'))
        max_order = result['max_order']
        next_order = max_order + 1 if max_order is not None else 0
        serializer.save(column_id=column_id, created_by=self.request.user, order=next_order)

    @action(detail=True, methods=['post'], permission_classes=[IsBoardEditor])
    def move(self, request, pk=None, board_id=None, column_id=None):
        card = self.get_object()
        serializer = CardMoveSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        to_column_id = serializer.validated_data['to_column_id']
        new_order = serializer.validated_data['new_order']

        from_column = card.column
        to_column = Column.objects.get(id=to_column_id, board_id=board_id)

        # Use large offset to avoid UNIQUE constraint conflicts
        offset = 10000

        if from_column == to_column:
            # Same column reordering
            if card.order != new_order:
                # Move the card to offset position first
                card.order = offset + new_order
                card.save(update_fields=['order'])

                if card.order < new_order:
                    # Moving down: shift cards up (card.order+1 to new_order)
                    Card.objects.filter(
                        column=to_column,
                        order__gt=card.order,
                        order__lte=new_order
                    ).update(order=models.F('order') - 1)
                else:
                    # Moving up: shift cards down (new_order to card.order-1)
                    Card.objects.filter(
                        column=to_column,
                        order__gte=new_order,
                        order__lt=offset + new_order
                    ).exclude(id=card.id).update(order=models.F('order') + 1)
        else:
            # Different column
            # First shift cards in target column to make room
            Card.objects.filter(column=to_column, order__gte=new_order).exclude(id=card.id).update(order=models.F('order') + 1)

            # Update the card's column
            card.column = to_column

            # Shift cards in source column
            Card.objects.filter(column=from_column, order__gt=card.order).update(order=models.F('order') - 1)

        # Set final order (after all shifts are done)
        card.order = new_order
        card.save(update_fields=['column', 'order', 'updated_at'])

        return Response(CardSerializer(card).data)


class PresenceViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = PresenceSerializer
    permission_classes = [IsBoardMember]

    def get_queryset(self):
        board_id = self.kwargs['board_id']
        return Presence.objects.filter(board_id=board_id, is_active=True).select_related('user', 'column', 'card')