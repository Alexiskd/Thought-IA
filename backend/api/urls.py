from django.urls import path
from . import views

urlpatterns = [
    path('health/', views.health, name='health'),
    path('generate/', views.generate_image, name='generate_image'),
    path('generate/demo/', views.generate_image_demo, name='generate_image_demo'),
]
