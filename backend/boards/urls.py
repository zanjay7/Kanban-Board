from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import BoardViewSet, BoardMemberViewSet, ColumnViewSet, CardViewSet, PresenceViewSet

router = DefaultRouter()
router.register(r'', BoardViewSet, basename='board')

board_members_router = DefaultRouter()
board_members_router.register(r'', BoardMemberViewSet, basename='board-member')

columns_router = DefaultRouter()
columns_router.register(r'', ColumnViewSet, basename='column')

cards_router = DefaultRouter()
cards_router.register(r'', CardViewSet, basename='card')

presence_router = DefaultRouter()
presence_router.register(r'', PresenceViewSet, basename='presence')

urlpatterns = [
    path('', include(router.urls)),
    path('<int:board_id>/members/', include(board_members_router.urls)),
    path('<int:board_id>/columns/', include(columns_router.urls)),
    path('<int:board_id>/columns/<int:column_id>/cards/', include(cards_router.urls)),
    path('<int:board_id>/presence/', include(presence_router.urls)),
]