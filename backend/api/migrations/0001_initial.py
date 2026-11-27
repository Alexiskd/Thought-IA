import uuid

from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = []

    operations = [
        migrations.CreateModel(
            name='Shot',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ('story_id', models.CharField(db_index=True, max_length=64)),
                ('index', models.PositiveIntegerField()),
                ('text', models.TextField()),
                ('seed', models.IntegerField(default=42)),
                ('kind', models.CharField(choices=[('video', 'Video'), ('still', 'Still')], default='video', max_length=8)),
                ('status', models.CharField(choices=[('IN_QUEUE', 'In Queue'), ('IN_PROGRESS', 'In Progress'), ('COMPLETED', 'Completed'), ('FAILED', 'Failed')], default='IN_QUEUE', max_length=16)),
                ('request_id', models.CharField(blank=True, max_length=128)),
                ('status_url', models.URLField(blank=True, max_length=500)),
                ('response_url', models.URLField(blank=True, max_length=500)),
                ('still_url', models.TextField(blank=True)),
                ('video_url', models.URLField(blank=True, max_length=1000)),
                ('error', models.TextField(blank=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
            ],
            options={
                'ordering': ['story_id', 'index', 'created_at'],
            },
        ),
    ]
