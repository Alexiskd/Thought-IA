import base64
import os
import re
import time

import requests
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework.views import APIView

from . import fal, prompting, scenes
from .models import Shot

OPENAI_API_KEY = os.environ.get('OPENAI_API_KEY', '')


@api_view(['GET'])
def health(request):
    return Response({'status': 'ok'})


@api_view(['POST'])
def generate_image(request):
    """Génère une image par IA à partir d'un prompt (ex: formes mathématiques)."""
    prompt = (request.data.get('prompt') or '').strip()
    if not prompt:
        return Response({'error': 'Le champ "prompt" est requis.'}, status=400)

    # Enrichit le prompt pour orienter vers les formes mathématiques
    full_prompt = (
        f"Illustration mathématique : {prompt}. "
        "Style clair et précis, fond blanc, traits géométriques nets, "
        "labels et annotations façon manuel de géométrie."
    )

    if not OPENAI_API_KEY:
        return Response(
            {'error': "Clé OPENAI_API_KEY manquante côté serveur."},
            status=500,
        )

    try:
        resp = requests.post(
            'https://api.openai.com/v1/images/generations',
            headers={'Authorization': f'Bearer {OPENAI_API_KEY}'},
            json={
                'model': 'gpt-image-1',
                'prompt': full_prompt,
                'size': '1024x1024',
                'n': 1,
            },
            timeout=120,
        )
        resp.raise_for_status()
        data = resp.json()['data'][0]
    except requests.RequestException as exc:
        return Response({'error': f"Erreur du fournisseur d'IA : {exc}"}, status=502)

    # Le modèle renvoie du base64 : on le renvoie tel quel au frontend
    if 'b64_json' in data:
        return Response({'image_base64': data['b64_json']})
    return Response({'image_url': data.get('url', '')})


@api_view(['GET'])
def generate_image_demo(request):
    """Petite forme SVG générée côté serveur, sans clé API (mode démo)."""
    import math
    n = int(request.GET.get('sides', 6))
    r = 45
    cx, cy = 50, 50
    points = ' '.join(
        f"{cx + r * math.cos(2 * math.pi * i / n):.1f},"
        f"{cy + r * math.sin(2 * math.pi * i / n):.1f}"
        for i in range(n)
    )
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
        f'<polygon points="{points}" fill="none" stroke="#4F46E5" stroke-width="2"/>'
        f'</svg>'
    )
    return HttpResponse(svg, content_type='image/svg+xml')


# ---------------------------------------------------------------------------
# Thought IA — génération live (image à chaque mot, vidéo à chaque phrase)
# ---------------------------------------------------------------------------

STORY_ID_RE = re.compile(r'^[A-Za-z0-9_-]{1,64}$')
MAX_KEYFRAME_LEN = 3_000_000  # ~2 Mo d'image en base64


def _seed(value, default: int = 42) -> int:
    try:
        return int(value) % 2_147_483_647
    except (TypeError, ValueError):
        return default


def _provider() -> str:
    return 'fal' if fal.enabled() else 'demo'


@api_view(['GET'])
def thought_config(request):
    """Indique au frontend quel fournisseur est actif (fal ou démo)."""
    provider = _provider()
    return Response({
        'provider': provider,
        'image_model': fal.image_model() if provider == 'fal' else 'demo-svg',
        'video_model': fal.video_model() if provider == 'fal' else 'demo-still',
    })


class LiveImageView(APIView):
    """POST {text, seed} -> image correspondant au texte tapé jusqu'ici."""

    throttle_scope = 'image'

    def post(self, request):
        text = prompting.clean(request.data.get('text', ''))
        if not text:
            return Response({'error': 'Le champ "text" est requis.'}, status=400)
        seed = _seed(request.data.get('seed'))
        started = time.perf_counter()
        if fal.enabled():
            try:
                image = fal.generate_image(prompting.image_prompt(text), seed)
            except fal.FalError as exc:
                return Response({'error': str(exc)}, status=502)
        else:
            image = scenes.svg_data_uri(text, seed)
        return Response({
            'image': image,
            'seed': seed,
            'provider': _provider(),
            'latency_ms': round((time.perf_counter() - started) * 1000),
        })


@api_view(['GET'])
def live_image_demo(request):
    """GET ?text=...&seed=... -> scène SVG de démonstration."""
    text = prompting.clean(request.GET.get('text', ''))
    return HttpResponse(scenes.build_svg(text, _seed(request.GET.get('seed'))), content_type='image/svg+xml')


class ShotListView(APIView):
    """POST {story_id, index, text, context?, keyframe?, seed?} -> crée un plan vidéo."""

    throttle_scope = 'shots'

    def post(self, request):
        story_id = str(request.data.get('story_id', ''))
        text = prompting.clean(request.data.get('text', ''))
        if not STORY_ID_RE.match(story_id) or not text:
            return Response({'error': '"story_id" et "text" sont requis.'}, status=400)
        try:
            index = max(0, int(request.data.get('index', 0)))
        except (TypeError, ValueError):
            return Response({'error': '"index" doit être un entier.'}, status=400)
        seed = _seed(request.data.get('seed'))
        context = prompting.clean(request.data.get('context', ''))
        keyframe = str(request.data.get('keyframe') or '')
        if len(keyframe) > MAX_KEYFRAME_LEN or not keyframe.startswith(('data:image/', 'https://')):
            keyframe = ''

        if not fal.enabled():
            shot = Shot.objects.create(
                story_id=story_id, index=index, text=text, seed=seed,
                kind=Shot.Kind.STILL, status=Shot.Status.COMPLETED,
                still_url=scenes.svg_data_uri(f'{context} {text}', seed),
            )
            return Response(shot.to_dict(), status=201)

        shot = Shot.objects.create(story_id=story_id, index=index, text=text, seed=seed)
        try:
            # Le modèle vidéo part d'une image : celle affichée en live si
            # elle est exploitable (les SVG ne le sont pas), sinon on la génère.
            if not keyframe or keyframe.startswith('data:image/svg'):
                keyframe = fal.generate_image(prompting.image_prompt(text), seed)
            queued = fal.submit_video(prompting.video_prompt(text, context), keyframe, seed)
        except fal.FalError as exc:
            shot.status, shot.error = Shot.Status.FAILED, str(exc)
            shot.save(update_fields=['status', 'error', 'updated_at'])
            return Response(shot.to_dict(), status=502)
        shot.request_id = queued['request_id']
        shot.status_url = queued['status_url']
        shot.response_url = queued['response_url']
        shot.save(update_fields=['request_id', 'status_url', 'response_url', 'updated_at'])
        return Response(shot.to_dict(), status=201)


class ShotDetailView(APIView):
    """GET -> état du plan ; interroge fal tant que le plan n'est pas terminé."""

    def get(self, request, shot_id):
        shot = get_object_or_404(Shot, pk=shot_id)
        if shot.kind == Shot.Kind.VIDEO and not shot.is_final and shot.status_url:
            try:
                status = fal.video_status(shot.status_url)
                if status == 'COMPLETED':
                    shot.video_url = fal.video_result(shot.response_url)
                    shot.status = Shot.Status.COMPLETED
                elif status in (Shot.Status.IN_QUEUE, Shot.Status.IN_PROGRESS):
                    shot.status = status
            except fal.FalError as exc:
                shot.status, shot.error = Shot.Status.FAILED, str(exc)
            shot.save(update_fields=['status', 'video_url', 'error', 'updated_at'])
        return Response(shot.to_dict())
