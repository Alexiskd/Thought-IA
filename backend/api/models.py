import uuid

from django.db import models


class Shot(models.Model):
    """Un plan vidéo = une phrase de l'histoire tapée par l'utilisateur."""

    class Status(models.TextChoices):
        IN_QUEUE = 'IN_QUEUE'
        IN_PROGRESS = 'IN_PROGRESS'
        COMPLETED = 'COMPLETED'
        FAILED = 'FAILED'

    class Kind(models.TextChoices):
        VIDEO = 'video'  # plan généré par un modèle vidéo
        STILL = 'still'  # mode démo : image fixe animée côté client

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    story_id = models.CharField(max_length=64, db_index=True)
    index = models.PositiveIntegerField()
    text = models.TextField()
    seed = models.IntegerField(default=42)
    kind = models.CharField(max_length=8, choices=Kind.choices, default=Kind.VIDEO)
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.IN_QUEUE)
    request_id = models.CharField(max_length=128, blank=True)
    status_url = models.URLField(max_length=500, blank=True)
    response_url = models.URLField(max_length=500, blank=True)
    still_url = models.TextField(blank=True)
    video_url = models.URLField(max_length=1000, blank=True)
    error = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['story_id', 'index', 'created_at']

    @property
    def is_final(self) -> bool:
        return self.status in (self.Status.COMPLETED, self.Status.FAILED)

    def to_dict(self) -> dict:
        return {
            'id': str(self.id),
            'story_id': self.story_id,
            'index': self.index,
            'text': self.text,
            'kind': self.kind,
            'status': self.status,
            'video_url': self.video_url or None,
            'still_url': self.still_url or None,
            'error': self.error or None,
        }
