import json
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async
from django.contrib.auth import get_user_model
from django.core.exceptions import PermissionDenied
from django.db import models

from .models import Board, BoardMember, Column, Card, Presence

User = get_user_model()


class BoardConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        self.board_id = self.scope['url_route']['kwargs']['board_id']
        self.user = self.scope['user']

        if not self.user.is_authenticated:
            await self.close(code=4001)
            return

        # Check board membership
        has_access = await self.check_board_access()
        if not has_access:
            await self.close(code=4003)
            return

        self.room_group_name = f'board_{self.board_id}'

        # Join room group
        await self.channel_layer.group_add(
            self.room_group_name,
            self.channel_name
        )

        await self.accept()

        # Send join event
        await self.channel_layer.group_send(
            self.room_group_name,
            {
                'type': 'user_joined',
                'user_id': self.user.id,
                'username': self.user.username,
                'avatar_url': self.user.avatar_url,
            }
        )

        # Update presence
        await self.update_presence(column_id=None, card_id=None)

    async def disconnect(self, close_code):
        if hasattr(self, 'room_group_name'):
            # Send leave event
            await self.channel_layer.group_send(
                self.room_group_name,
                {
                    'type': 'user_left',
                    'user_id': self.user.id,
                }
            )

            # Leave room group
            await self.channel_layer.group_discard(
                self.room_group_name,
                self.channel_name
            )

            # Deactivate presence
            await self.deactivate_presence()

    async def receive(self, text_data):
        try:
            data = json.loads(text_data)
            event_type = data.get('type')
            payload = data.get('payload', {})

            # Check permissions for mutating events
            if event_type in self.mutating_events():
                can_mutate = await self.check_editor_permission()
                if not can_mutate:
                    await self.send_error('FORBIDDEN', 'You do not have permission to perform this action.')
                    return

            handler = getattr(self, f'handle_{event_type}', None)
            if handler:
                await handler(payload)
            else:
                await self.send_error('UNKNOWN_EVENT', f'Unknown event type: {event_type}')

        except json.JSONDecodeError:
            await self.send_error('INVALID_JSON', 'Invalid JSON payload.')
        except Exception as e:
            await self.send_error('SERVER_ERROR', str(e))

    def mutating_events(self):
        return {
            'card:move', 'card:create', 'card:update', 'card:delete',
            'column:create', 'column:update', 'column:delete', 'column:reorder',
        }

    async def check_board_access(self):
        return await database_sync_to_async(
            lambda: BoardMember.objects.filter(
                board_id=self.board_id,
                user=self.user
            ).exists() or Board.objects.filter(
                id=self.board_id,
                owner=self.user
            ).exists()
        )()

    async def check_editor_permission(self):
        return await database_sync_to_async(
            lambda: Board.objects.filter(
                id=self.board_id,
                owner=self.user
            ).exists() or BoardMember.objects.filter(
                board_id=self.board_id,
                user=self.user,
                role__in=[BoardMember.Role.OWNER, BoardMember.Role.EDITOR]
            ).exists()
        )()

    # Event handlers
    async def handle_join(self, payload):
        # Already joined on connect, just update presence
        column_id = payload.get('column_id')
        card_id = payload.get('card_id')
        await self.update_presence(column_id, card_id)

    async def handle_leave(self, payload):
        await self.deactivate_presence()
        await self.close(code=1000)

    async def handle_presence_update(self, payload):
        column_id = payload.get('column_id')
        card_id = payload.get('card_id')
        await self.update_presence(column_id, card_id)

    async def handle_card_move(self, payload):
        card_id = payload.get('card_id')
        from_column_id = payload.get('from_column_id')
        to_column_id = payload.get('to_column_id')
        new_order = payload.get('new_order')

        card = await self.move_card(card_id, from_column_id, to_column_id, new_order)
        if card:
            await self.channel_layer.group_send(
                self.room_group_name,
                {
                    'type': 'card_moved',
                    'card_id': card.id,
                    'from_column_id': from_column_id,
                    'to_column_id': to_column_id,
                    'new_order': new_order,
                    'moved_by': self.user.id,
                }
            )

    async def handle_card_create(self, payload):
        column_id = payload.get('column_id')
        title = payload.get('title')
        description = payload.get('description', '')
        order = payload.get('order', 0)

        card = await self.create_card(column_id, title, description, order)
        if card:
            await self.channel_layer.group_send(
                self.room_group_name,
                {
                    'type': 'card_created',
                    'card': await self.serialize_card(card),
                    'column_id': column_id,
                    'created_by': self.user.id,
                }
            )

    async def handle_card_update(self, payload):
        card_id = payload.get('card_id')
        changes = {k: v for k, v in payload.items() if k != 'card_id'}

        card = await self.update_card(card_id, changes)
        if card:
            await self.channel_layer.group_send(
                self.room_group_name,
                {
                    'type': 'card_updated',
                    'card_id': card.id,
                    'changes': changes,
                    'updated_by': self.user.id,
                }
            )

    async def handle_card_delete(self, payload):
        card_id = payload.get('card_id')
        column_id = await self.delete_card(card_id)
        if column_id:
            await self.channel_layer.group_send(
                self.room_group_name,
                {
                    'type': 'card_deleted',
                    'card_id': card_id,
                    'column_id': column_id,
                }
            )

    async def handle_column_create(self, payload):
        name = payload.get('name')
        order = payload.get('order', 0)

        column = await self.create_column(name, order)
        if column:
            await self.channel_layer.group_send(
                self.room_group_name,
                {
                    'type': 'column_created',
                    'column': await self.serialize_column(column),
                    'created_by': self.user.id,
                }
            )

    async def handle_column_update(self, payload):
        column_id = payload.get('column_id')
        changes = {k: v for k, v in payload.items() if k != 'column_id'}

        column = await self.update_column(column_id, changes)
        if column:
            await self.channel_layer.group_send(
                self.room_group_name,
                {
                    'type': 'column_updated',
                    'column_id': column.id,
                    'changes': changes,
                    'updated_by': self.user.id,
                }
            )

    async def handle_column_delete(self, payload):
        column_id = payload.get('column_id')
        await self.delete_column(column_id)
        await self.channel_layer.group_send(
            self.room_group_name,
            {
                'type': 'column_deleted',
                'column_id': column_id,
            }
        )

    async def handle_column_reorder(self, payload):
        column_orders = payload.get('column_orders', [])
        await self.reorder_columns(column_orders)
        await self.channel_layer.group_send(
            self.room_group_name,
            {
                'type': 'column_reordered',
                'column_orders': column_orders,
            }
        )

    # Database operations
    @database_sync_to_async
    def update_presence(self, column_id, card_id):
        column = None
        card = None
        if column_id:
            try:
                column = Column.objects.get(id=column_id, board_id=self.board_id)
            except Column.DoesNotExist:
                pass
        if card_id:
            try:
                card = Card.objects.get(id=card_id, column__board_id=self.board_id)
            except Card.DoesNotExist:
                pass

        Presence.update_presence(self.user, Board.objects.get(id=self.board_id), column, card)

    @database_sync_to_async
    def deactivate_presence(self):
        Presence.objects.filter(user=self.user, board_id=self.board_id).update(is_active=False)

    @database_sync_to_async
    def move_card(self, card_id, from_column_id, to_column_id, new_order):
        try:
            card = Card.objects.select_related('column').get(id=card_id, column__board_id=self.board_id)
            if card.column_id != from_column_id:
                return None

            from_column = card.column
            to_column = Column.objects.get(id=to_column_id, board_id=self.board_id)

            # Shift cards in target column
            Card.objects.filter(column=to_column, order__gte=new_order).update(
                order=models.F('order') + 1
            )

            # Shift cards in source column (if different)
            if from_column != to_column:
                Card.objects.filter(column=from_column, order__gt=card.order).update(
                    order=models.F('order') - 1
                )

            card.column = to_column
            card.order = new_order
            card.save(update_fields=['column', 'order', 'updated_at'])
            return card
        except (Card.DoesNotExist, Column.DoesNotExist):
            return None

    @database_sync_to_async
    def create_card(self, column_id, title, description, order):
        try:
            column = Column.objects.get(id=column_id, board_id=self.board_id)
            # Shift existing cards
            Card.objects.filter(column=column, order__gte=order).update(
                order=models.F('order') + 1
            )
            card = Card.objects.create(
                column=column,
                title=title,
                description=description,
                order=order,
                created_by=self.user
            )
            return card
        except Column.DoesNotExist:
            return None

    @database_sync_to_async
    def update_card(self, card_id, changes):
        try:
            card = Card.objects.get(id=card_id, column__board_id=self.board_id)
            allowed_fields = ['title', 'description', 'assignee_id', 'order']
            for field, value in changes.items():
                if field in allowed_fields:
                    setattr(card, field, value)
            card.save(update_fields=list(changes.keys()) + ['updated_at'])
            return card
        except Card.DoesNotExist:
            return None

    @database_sync_to_async
    def delete_card(self, card_id):
        try:
            card = Card.objects.select_related('column').get(id=card_id, column__board_id=self.board_id)
            column_id = card.column_id
            card.delete()
            return column_id
        except Card.DoesNotExist:
            return None

    @database_sync_to_async
    def create_column(self, name, order):
        # Shift existing columns
        Column.objects.filter(board_id=self.board_id, order__gte=order).update(
            order=models.F('order') + 1
        )
        column = Column.objects.create(
            board_id=self.board_id,
            name=name,
            order=order
        )
        return column

    @database_sync_to_async
    def update_column(self, column_id, changes):
        try:
            column = Column.objects.get(id=column_id, board_id=self.board_id)
            allowed_fields = ['name', 'order']
            for field, value in changes.items():
                if field in allowed_fields:
                    setattr(column, field, value)
            column.save(update_fields=list(changes.keys()) + ['updated_at'])
            return column
        except Column.DoesNotExist:
            return None

    @database_sync_to_async
    def delete_column(self, column_id):
        try:
            column = Column.objects.get(id=column_id, board_id=self.board_id)
            column.delete()
        except Column.DoesNotExist:
            pass

    @database_sync_to_async
    def reorder_columns(self, column_orders):
        columns = Column.objects.filter(board_id=self.board_id, id__in=[co['id'] for co in column_orders])
        column_map = {c.id: c for c in columns}
        for co in column_orders:
            if co['id'] in column_map:
                column_map[co['id']].order = co['order']
        Column.objects.bulk_update(column_map.values(), ['order'])

    @database_sync_to_async
    def serialize_card(self, card):
        return {
            'id': card.id,
            'column': card.column_id,
            'title': card.title,
            'description': card.description,
            'order': card.order,
            'assignee_id': card.assignee_id,
            'created_by_id': card.created_by_id,
            'created_at': card.created_at.isoformat(),
            'updated_at': card.updated_at.isoformat(),
        }

    @database_sync_to_async
    def serialize_column(self, column):
        return {
            'id': column.id,
            'board': column.board_id,
            'name': column.name,
            'order': column.order,
            'created_at': column.created_at.isoformat(),
            'updated_at': column.updated_at.isoformat(),
        }

    # Broadcast handlers
    async def user_joined(self, event):
        await self.send(text_data=json.dumps({
            'type': 'user:joined',
            'payload': event,
        }))

    async def user_left(self, event):
        await self.send(text_data=json.dumps({
            'type': 'user:left',
            'payload': event,
        }))

    async def presence_update(self, event):
        await self.send(text_data=json.dumps({
            'type': 'presence:update',
            'payload': event,
        }))

    async def card_moved(self, event):
        await self.send(text_data=json.dumps({
            'type': 'card:moved',
            'payload': event,
        }))

    async def card_created(self, event):
        await self.send(text_data=json.dumps({
            'type': 'card:created',
            'payload': event,
        }))

    async def card_updated(self, event):
        await self.send(text_data=json.dumps({
            'type': 'card:updated',
            'payload': event,
        }))

    async def card_deleted(self, event):
        await self.send(text_data=json.dumps({
            'type': 'card:deleted',
            'payload': event,
        }))

    async def column_created(self, event):
        await self.send(text_data=json.dumps({
            'type': 'column:created',
            'payload': event,
        }))

    async def column_updated(self, event):
        await self.send(text_data=json.dumps({
            'type': 'column:updated',
            'payload': event,
        }))

    async def column_deleted(self, event):
        await self.send(text_data=json.dumps({
            'type': 'column:deleted',
            'payload': event,
        }))

    async def column_reordered(self, event):
        await self.send(text_data=json.dumps({
            'type': 'column:reordered',
            'payload': event,
        }))

    async def send_error(self, code, message):
        await self.send(text_data=json.dumps({
            'type': 'error',
            'payload': {'code': code, 'message': message},
        }))