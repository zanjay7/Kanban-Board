from rest_framework import serializers
from django.contrib.auth import get_user_model
from .models import Board, BoardMember, Column, Card, Presence

User = get_user_model()


class UserMinimalSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'avatar_url']


class BoardMemberSerializer(serializers.ModelSerializer):
    user = UserMinimalSerializer(read_only=True)
    user_id = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.all(),
        source='user',
        write_only=True
    )

    class Meta:
        model = BoardMember
        fields = ['id', 'user', 'user_id', 'role', 'joined_at']
        read_only_fields = ['id', 'joined_at']


class CardSerializer(serializers.ModelSerializer):
    assignee = UserMinimalSerializer(read_only=True)
    assignee_id = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.all(),
        source='assignee',
        write_only=True,
        required=False,
        allow_null=True
    )
    created_by = UserMinimalSerializer(read_only=True)

    class Meta:
        model = Card
        fields = [
            'id', 'column', 'title', 'description', 'order',
            'assignee', 'assignee_id', 'created_by',
            'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'column', 'created_by', 'created_at', 'updated_at']


class CardMoveSerializer(serializers.Serializer):
    to_column_id = serializers.IntegerField()
    new_order = serializers.IntegerField(min_value=0)


class ColumnSerializer(serializers.ModelSerializer):
    cards = CardSerializer(many=True, read_only=True)
    cards_count = serializers.IntegerField(source='cards.count', read_only=True)

    class Meta:
        model = Column
        fields = ['id', 'board', 'name', 'order', 'cards', 'cards_count', 'created_at', 'updated_at']
        read_only_fields = ['id', 'board', 'created_at', 'updated_at']


class ColumnReorderSerializer(serializers.Serializer):
    column_orders = serializers.ListField(
        child=serializers.DictField(child=serializers.IntegerField()),
        min_length=1
    )


class BoardListSerializer(serializers.ModelSerializer):
    owner = UserMinimalSerializer(read_only=True)
    columns_count = serializers.IntegerField(source='columns.count', read_only=True)
    cards_count = serializers.SerializerMethodField()

    class Meta:
        model = Board
        fields = ['id', 'name', 'description', 'owner', 'columns_count', 'cards_count', 'created_at', 'updated_at']
        read_only_fields = ['id', 'owner', 'created_at', 'updated_at']

    def get_cards_count(self, obj):
        return Card.objects.filter(column__board=obj).count()


class BoardDetailSerializer(serializers.ModelSerializer):
    owner = UserMinimalSerializer(read_only=True)
    columns = ColumnSerializer(many=True, read_only=True)
    memberships = BoardMemberSerializer(many=True, read_only=True)
    user_role = serializers.SerializerMethodField()

    class Meta:
        model = Board
        fields = [
            'id', 'name', 'description', 'owner',
            'columns', 'memberships', 'user_role',
            'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'owner', 'created_at', 'updated_at']

    def get_user_role(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            try:
                membership = obj.memberships.get(user=request.user)
                return membership.role
            except BoardMember.DoesNotExist:
                if obj.owner == request.user:
                    return BoardMember.Role.OWNER
        return None


class BoardCreateUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Board
        fields = ['id', 'name', 'description']
        read_only_fields = ['id']

    def create(self, validated_data):
        validated_data['owner'] = self.context['request'].user
        board = super().create(validated_data)
        BoardMember.objects.create(
            board=board,
            user=self.context['request'].user,
            role=BoardMember.Role.OWNER
        )
        return board


class PresenceSerializer(serializers.ModelSerializer):
    user = UserMinimalSerializer(read_only=True)
    column = serializers.PrimaryKeyRelatedField(read_only=True)
    card = serializers.PrimaryKeyRelatedField(read_only=True)

    class Meta:
        model = Presence
        fields = ['id', 'user', 'column', 'card', 'last_seen', 'is_active']
        read_only_fields = fields