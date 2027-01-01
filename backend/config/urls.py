"""
Корневая URL-конфигурация проекта config.
Объединяет маршруты админки, JWT-аутентификации, AI-сервиса, заметок и социальной аутентификации.
"""
from django.contrib import admin
from django.http import JsonResponse
from django.urls import path, include
from django.conf import settings
from rest_framework_simplejwt.views import TokenRefreshView

from apps.users.views import EmailTokenObtainPairView, RegisterView
from .views import index


def health_check(request):
    """Эндпоинт проверки здоровья Django-сервиса."""
    return JsonResponse({"status": "healthy", "service": "django"})


urlpatterns = [
    path("", index),
    path("api/users/register/", RegisterView.as_view(), name="register"),
    path("api/token/", EmailTokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("api/token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path('api/health/', health_check, name='health'),
    path("api/ai/", include("ai.urls")),
    path("api/", include("apps.notes.urls")),
    path('social-auth/', include('social_django.urls', namespace='social')),
]

# Админка монтируется только если явно включена (dev / локальный доступ)
if settings.INCLUDE_DJANGO_ADMIN:
    urlpatterns += [path('admin/', admin.site.urls)]