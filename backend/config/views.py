"""
Корневые представления проекта.
"""
from django.conf import settings
from django.shortcuts import render


def index(request):
    """Отдаёт главную страницу (index.html) с лимитом длины текста из settings."""
    return render(request, "index.html", {
        "max_text_length": settings.MAX_SUMMARIZE_TEXT_LENGTH,
    })
