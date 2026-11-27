"""Client minimal pour fal.ai (génération d'images et de plans vidéo).

- Image : appel synchrone `https://fal.run/<modèle>` (FLUX schnell par défaut,
  ~1 s, image renvoyée en data URI grâce à `sync_mode`).
- Vidéo : file d'attente `https://queue.fal.run/<modèle>` (LTX image-to-video
  par défaut). Les URLs de statut/résultat renvoyées par fal sont stockées
  côté serveur : le client ne peut jamais en fournir (pas de SSRF).

Les modèles sont configurables par variables d'environnement.
"""
from __future__ import annotations

import os

import requests

RUN_URL = 'https://fal.run'
QUEUE_URL = 'https://queue.fal.run'


class FalError(Exception):
    pass


def api_key() -> str:
    return os.environ.get('FAL_KEY', '').strip()


def enabled() -> bool:
    return bool(api_key())


def image_model() -> str:
    return os.environ.get('FAL_IMAGE_MODEL', 'fal-ai/flux/schnell')


def video_model() -> str:
    return os.environ.get('FAL_VIDEO_MODEL', 'fal-ai/ltx-video/image-to-video')


def _headers() -> dict[str, str]:
    return {'Authorization': f'Key {api_key()}', 'Content-Type': 'application/json'}


def _check(resp: requests.Response) -> dict:
    if resp.status_code >= 400:
        try:
            detail = resp.json().get('detail', resp.text)
        except ValueError:
            detail = resp.text
        raise FalError(f'fal.ai {resp.status_code} : {str(detail)[:300]}')
    try:
        return resp.json()
    except ValueError as exc:
        raise FalError('Réponse fal.ai illisible.') from exc


def generate_image(prompt: str, seed: int, width: int = 768, height: int = 512) -> str:
    """Génère une image et renvoie son URL (data URI en sync_mode)."""
    steps = int(os.environ.get('FAL_IMAGE_STEPS', '4'))
    try:
        resp = requests.post(
            f'{RUN_URL}/{image_model()}',
            headers=_headers(),
            json={
                'prompt': prompt,
                'seed': seed,
                'image_size': {'width': width, 'height': height},
                'num_inference_steps': steps,
                'num_images': 1,
                'sync_mode': True,
                'enable_safety_checker': True,
            },
            timeout=60,
        )
    except requests.RequestException as exc:
        raise FalError(f'fal.ai injoignable : {exc}') from exc
    images = _check(resp).get('images') or []
    if not images or not images[0].get('url'):
        raise FalError("fal.ai n'a renvoyé aucune image.")
    return images[0]['url']


def submit_video(prompt: str, image_url: str, seed: int) -> dict:
    """Met un plan vidéo en file d'attente. Renvoie request_id/status_url/response_url."""
    try:
        resp = requests.post(
            f'{QUEUE_URL}/{video_model()}',
            headers=_headers(),
            json={'prompt': prompt, 'image_url': image_url, 'seed': seed},
            timeout=60,
        )
    except requests.RequestException as exc:
        raise FalError(f'fal.ai injoignable : {exc}') from exc
    data = _check(resp)
    for key in ('request_id', 'status_url', 'response_url'):
        if not data.get(key):
            raise FalError(f'Réponse de file fal.ai incomplète ({key}).')
    return data


def video_status(status_url: str) -> str:
    try:
        resp = requests.get(status_url, headers=_headers(), timeout=30)
    except requests.RequestException as exc:
        raise FalError(f'fal.ai injoignable : {exc}') from exc
    return str(_check(resp).get('status', 'IN_QUEUE'))


def video_result(response_url: str) -> str:
    try:
        resp = requests.get(response_url, headers=_headers(), timeout=30)
    except requests.RequestException as exc:
        raise FalError(f'fal.ai injoignable : {exc}') from exc
    video = _check(resp).get('video') or {}
    if not video.get('url'):
        raise FalError("fal.ai n'a renvoyé aucune vidéo.")
    return video['url']
