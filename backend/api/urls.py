from django.urls import path
from . import views

urlpatterns = [
    path('health/', views.health, name='health'),
    path('generate/', views.generate_image, name='generate_image'),
    path('generate/demo/', views.generate_image_demo, name='generate_image_demo'),
    # Thought IA
    path('config/', views.thought_config, name='thought_config'),
    path('live/image/', views.LiveImageView.as_view(), name='live_image'),
    path('live/image/demo/', views.live_image_demo, name='live_image_demo'),
    path('shots/', views.ShotListView.as_view(), name='shot_list'),
    path('shots/<uuid:shot_id>/', views.ShotDetailView.as_view(), name='shot_detail'),
]
