"""
Представления API для обработки запросов.
"""
from django.conf import settings
from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework.views import APIView
from rest_framework.generics import ListAPIView, DestroyAPIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from apps.notes.models import Note
from apps.users.models import AIRequest
from apps.users.serializers import AIRequestSerializer

from .services import summarize_text, AIServiceUnavailable


class SummarizeView(APIView):
    """
    Эндпоинт для суммаризации текста.

    Принимает один из двух вариантов тела запроса:
    - {"text": "..."} — суммаризация произвольного текста;
    - {"note_id": 5}  — суммаризация сохранённой заметки текущего
      пользователя; текст берётся из note.content на сервере (не из
      того, что прислал клиент), чтобы нельзя было подсунуть произвольный
      текст под видом чужой заметки.

    Сохраняет каждый запрос в историю (AIRequest), опционально со
    ссылкой на заметку.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        note_id = request.data.get("note_id")
        note = None

        if note_id:
            note = get_object_or_404(Note, id=note_id, user=request.user)
            text = note.content
        else:
            text = request.data.get("text")

        if not text:
            return Response({"error": "Text is required"}, status=400)

        if len(text) > settings.MAX_SUMMARIZE_TEXT_LENGTH:
            return Response(
                {
                    "error": (
                        f"Текст слишком длинный: {len(text)} символов, "
                        f"максимум {settings.MAX_SUMMARIZE_TEXT_LENGTH}."
                    )
                },
                status=400,
            )

        try:
            result = summarize_text(text)
        except AIServiceUnavailable:
            return Response(
                {"error": "AI-сервис временно недоступен. Попробуйте позже."},
                status=503,
            )

        entry = AIRequest.objects.create(
            user=request.user,
            note=note,
            input_text=text,
            summary=result,
        )

        return Response(AIRequestSerializer(entry).data)


class HistoryView(ListAPIView):
    """
    История суммаризаций текущего пользователя, от новых к старым.

    get_queryset фильтрует по request.user — это и есть защита от чужих
    данных: пользователь физически не может получить чужие записи,
    даже зная чужой id, потому что запрос к БД изначально их не включает.

    Поддерживает query-параметры:
    - note_id           — только записи, привязанные к конкретной заметке
    - date_from/date_to — диапазон дат (YYYY-MM-DD), включительно
    - q                 — поиск по подстроке в исходном тексте или результате
    """
    serializer_class = AIRequestSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        qs = AIRequest.objects.filter(user=self.request.user)

        note_id = self.request.query_params.get("note_id")
        if note_id:
            qs = qs.filter(note_id=note_id)

        date_from = self.request.query_params.get("date_from")
        if date_from:
            qs = qs.filter(created_at__date__gte=date_from)

        date_to = self.request.query_params.get("date_to")
        if date_to:
            qs = qs.filter(created_at__date__lte=date_to)

        query = self.request.query_params.get("q")
        if query:
            qs = qs.filter(Q(input_text__icontains=query) | Q(summary__icontains=query))

        return qs


class HistoryDetailView(DestroyAPIView):
    """
    Удаление одной записи истории.

    get_queryset тоже фильтрует по request.user — попытка удалить чужую
    запись по id вернёт 404, а не 403, потому что запись для этого
    пользователя как будто не существует (стандартная практика DRF,
    чтобы не подтверждать чужим факт существования записи под этим id).
    """
    serializer_class = AIRequestSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return AIRequest.objects.filter(user=self.request.user)
