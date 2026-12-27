"""
Маршрутизация URL для приложения.
"""
from django.urls import path
from .views import SummarizeView, HistoryView, HistoryDetailView

urlpatterns = [
    # POST-эндпоинт для суммаризации текста (по text или по note_id)
    path("summarize/", SummarizeView.as_view()),
    # GET-эндпоинт истории суммаризаций текущего пользователя (с фильтрами)
    path("history/", HistoryView.as_view()),
    # DELETE-эндпоинт удаления одной записи истории
    path("history/<int:pk>/", HistoryDetailView.as_view()),
]
