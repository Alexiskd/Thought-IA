"""Construction des prompts envoyés aux modèles."""
from __future__ import annotations

import os
import re

MAX_LEN = 600


def clean(text: str) -> str:
    return re.sub(r'\s+', ' ', text or '').strip()[:MAX_LEN]


def style() -> str:
    return os.environ.get('PROMPT_STYLE', 'cinematic lighting, highly detailed, coherent composition')


def image_prompt(text: str) -> str:
    return f'{clean(text)}. {style()}'


def video_prompt(sentence: str, context: str = '') -> str:
    sentence, context = clean(sentence), clean(context)[:300]
    parts = [sentence]
    if context:
        parts.append(f'Story so far: {context}')
    parts.append(f'Smooth camera motion, {style()}')
    return '. '.join(p.rstrip('.') for p in parts)
