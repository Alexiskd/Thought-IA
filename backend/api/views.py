import base64
import os

import requests
from django.http import HttpResponse
from rest_framework.decorators import api_view
from rest_framework.response import Response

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
