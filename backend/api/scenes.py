"""Générateur de scènes SVG à partir de mots-clés (mode démo, sans clé API).

Module volontairement indépendant de Django : il transforme un texte libre
(« Une forêt au coucher du soleil, près d'un lac ») en illustration vectorielle
déterministe pour une seed donnée. Chaque mot-clé reconnu ajoute un calque.
"""
from __future__ import annotations

import base64
import random
import re
import unicodedata

WIDTH, HEIGHT = 768, 512
HORIZON = 300

# mot-clé (sans accents, minuscules) -> élément de scène
KEYWORDS: dict[str, tuple[str, ...]] = {
    'night': ('nuit', 'night', 'etoile', 'etoiles', 'star', 'stars', 'lune', 'moon', 'minuit'),
    'sunset': ('coucher', 'couchant', 'crepuscule', 'sunset', 'aube', 'aurore', 'lever', 'leve', 'sunrise', 'dusk'),
    'sun': ('soleil', 'sun', 'ensoleille', 'ete'),
    'forest': ('foret', 'forets', 'arbre', 'arbres', 'sapin', 'sapins', 'bois', 'forest', 'tree', 'trees', 'pins'),
    'water': ('lac', 'mer', 'ocean', 'plage', 'riviere', 'eau', 'lake', 'sea', 'river', 'beach', 'port'),
    'mountain': ('montagne', 'montagnes', 'mont', 'alpes', 'colline', 'collines', 'mountain', 'mountains', 'hill', 'volcan'),
    'snow': ('neige', 'hiver', 'enneige', 'enneigee', 'enneigees', 'enneiges', 'snow', 'winter', 'glace'),
    'city': ('ville', 'paris', 'immeuble', 'immeubles', 'city', 'tour', 'tours', 'building', 'rue', 'quartier'),
    'boat': ('bateau', 'voilier', 'navire', 'barque', 'boat', 'sailboat', 'ship'),
    'wolf': ('loup', 'loups', 'wolf', 'renard', 'chien', 'fox', 'dog'),
    'birds': ('oiseau', 'oiseaux', 'bird', 'birds', 'mouette', 'mouettes', 'aigle'),
    'rain': ('pluie', 'orage', 'pluvieux', 'rain', 'storm', 'tempete'),
    'desert': ('desert', 'sable', 'dune', 'dunes', 'sand', 'sahara'),
    'clouds': ('nuage', 'nuages', 'cloud', 'clouds', 'brume', 'brouillard', 'fog'),
}

PALETTES = {
    'day': ('#2563eb', '#60a5fa', '#bae6fd'),
    'sunset': ('#1e1b4b', '#a21caf', '#fb923c'),
    'night': ('#020617', '#0f0a2e', '#312e81'),
    'rain': ('#1f2937', '#475569', '#94a3b8'),
    'neutral': ('#1f2937', '#475569', '#cbd5e1'),
}


def _strip(text: str) -> str:
    text = unicodedata.normalize('NFKD', text.lower())
    return ''.join(c for c in text if not unicodedata.combining(c))


def detect(text: str) -> set[str]:
    """Renvoie l'ensemble des éléments de scène évoqués par le texte."""
    words = set(re.findall(r"[a-z]+", _strip(text)))
    return {feature for feature, keys in KEYWORDS.items() if words & set(keys)}


def _ridge(rng: random.Random, base: int, amp: float, color: str, opacity: float = 1.0) -> str:
    phases = [rng.uniform(0, 6) for _ in range(3)]
    import math
    pts = [f'0,{base + 2}']
    for i in range(0, 65):
        u = i / 64
        y = base - amp * (0.55 + 0.25 * math.sin(u * 7 + phases[0])
                          + 0.15 * math.sin(u * 17 + phases[1]) + 0.08 * math.sin(u * 41 + phases[2]))
        pts.append(f'{u * WIDTH:.1f},{y:.1f}')
    pts.append(f'{WIDTH},{base + 2}')
    return f'<polygon points="{" ".join(pts)}" fill="{color}" opacity="{opacity}"/>'


def _pine(cx: float, base: float, h: float, color: str) -> str:
    w = h * 0.42
    parts = [f'<rect x="{cx - h * 0.025:.1f}" y="{base - h * 0.12:.1f}" width="{h * 0.05:.1f}" height="{h * 0.12:.1f}" fill="{color}"/>']
    for k in range(4):
        yb = base - h * 0.1 - k * h * 0.2
        ww = w * (1 - k * 0.2)
        parts.append(f'<polygon points="{cx - ww / 2:.1f},{yb:.1f} {cx + ww / 2:.1f},{yb:.1f} {cx:.1f},{yb - h * 0.38:.1f}" fill="{color}"/>')
    return ''.join(parts)


def build_svg(text: str, seed: int = 42) -> str:
    """Construit une scène SVG (768x512) à partir du texte."""
    f = detect(text)
    rng = random.Random(seed)
    if 'night' in f:
        pal = 'night'
    elif 'sunset' in f:
        pal = 'sunset'
    elif 'rain' in f:
        pal = 'rain'
    elif f & {'sun', 'water', 'desert', 'boat'}:
        pal = 'day'
    else:
        pal = 'neutral'
    top, mid, low = PALETTES[pal]
    out: list[str] = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {WIDTH} {HEIGHT}" width="{WIDTH}" height="{HEIGHT}">',
        '<defs>',
        f'<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{top}"/>'
        f'<stop offset="0.6" stop-color="{mid}"/><stop offset="1" stop-color="{low}"/></linearGradient>',
        '<radialGradient id="glow"><stop offset="0" stop-color="#fde68a" stop-opacity="0.75"/>'
        '<stop offset="1" stop-color="#fb923c" stop-opacity="0"/></radialGradient>',
        f'<linearGradient id="water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{low}" stop-opacity="0.85"/>'
        f'<stop offset="1" stop-color="{top}"/></linearGradient>',
        '</defs>',
        f'<rect width="{WIDTH}" height="{HORIZON + 1}" fill="url(#sky)"/>',
    ]

    if pal == 'night':
        for _ in range(110):
            x, y, r = rng.uniform(0, WIDTH), rng.uniform(0, HORIZON * 0.85), rng.uniform(0.4, 1.6)
            out.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.1f}" fill="#fff" opacity="{rng.uniform(0.4, 1):.2f}"/>')
        out.append(f'<circle cx="600" cy="90" r="30" fill="#eef2ff"/><circle cx="614" cy="82" r="27" fill="{top}"/>')
    elif 'sun' in f or pal == 'sunset':
        sy = HORIZON - 25 if pal == 'sunset' else 110
        out.append(f'<circle cx="384" cy="{sy}" r="190" fill="url(#glow)"/>')
        out.append(f'<circle cx="384" cy="{sy}" r="42" fill="#fff1c2"/>')

    if 'clouds' in f or pal == 'rain':
        for _ in range(6):
            x, y = rng.uniform(-50, WIDTH), rng.uniform(30, 170)
            out.append(f'<ellipse cx="{x:.0f}" cy="{y:.0f}" rx="{rng.uniform(70, 140):.0f}" ry="{rng.uniform(14, 26):.0f}" '
                       f'fill="#e2e8f0" opacity="{0.25 if pal != "rain" else 0.5}"/>')

    mountain_far = '#7e22ce' if pal == 'sunset' else '#64748b' if pal != 'night' else '#1e1b4b'
    if 'snow' in f:
        mountain_far = '#e2e8f0'
    if 'mountain' in f:
        out.append(_ridge(rng, HORIZON, 150, mountain_far, 0.9))
    near = '#4c1d95' if pal == 'sunset' else '#94a3b8' if 'snow' in f else '#334155'
    out.append(_ridge(rng, HORIZON, 45, near, 1))

    if 'desert' in f:
        out.append(f'<path d="M0 {HORIZON} Q 200 {HORIZON - 40} 400 {HORIZON} T {WIDTH} {HORIZON} V {HEIGHT} H 0 Z" fill="#d97706"/>')

    ground = '#e2e8f0' if 'snow' in f else '#d97706' if 'desert' in f else '#1e293b'
    out.append(f'<rect y="{HORIZON}" width="{WIDTH}" height="{HEIGHT - HORIZON}" fill="{ground}"/>')

    if 'water' in f:
        out.append(f'<rect y="{HORIZON}" width="{WIDTH}" height="{HEIGHT - HORIZON}" fill="url(#water)"/>')
        for _ in range(70):
            y = HORIZON + (rng.random() ** 1.4) * (HEIGHT - HORIZON)
            out.append(f'<rect x="{rng.uniform(0, WIDTH):.0f}" y="{y:.0f}" width="{rng.uniform(8, 60):.0f}" height="1.5" '
                       f'fill="#fff" opacity="{rng.uniform(0.05, 0.18):.2f}"/>')

    if 'city' in f:
        x = 0.0
        while x < WIDTH:
            w, h = rng.uniform(30, 70), rng.uniform(40, 170)
            out.append(f'<rect x="{x:.0f}" y="{HORIZON - h:.0f}" width="{w:.0f}" height="{h:.0f}" fill="#0f172a"/>')
            for _ in range(int(h // 18)):
                if rng.random() < (0.6 if pal == 'night' else 0.25):
                    out.append(f'<rect x="{x + rng.uniform(4, w - 8):.0f}" y="{HORIZON - rng.uniform(8, h - 6):.0f}" '
                               f'width="4" height="5" fill="#fde68a" opacity="0.85"/>')
            x += w + rng.uniform(2, 10)

    if 'forest' in f:
        col = '#14081a' if pal == 'sunset' else '#020617' if pal == 'night' else '#0f2a1f'
        trees = sorted((rng.uniform(0, WIDTH), rng.uniform(45, 110)) for _ in range(46))
        for cx, h in trees:
            out.append(_pine(cx, HORIZON + 14, h, col))
        for cx, h in ((30, 290), (85, 220), (130, 170)):
            out.append(_pine(cx, HEIGHT + 10, h, '#06120d'))

    if 'boat' in f:
        bx, by = rng.uniform(420, 620), HORIZON + 30
        out.append(f'<g transform="translate({bx:.0f},{by})">'
                   '<polygon points="-42,-4 42,-4 30,8 -30,8" fill="#0f172a"/>'
                   '<rect x="-1" y="-95" width="2.5" height="92" fill="#0f172a"/>'
                   '<polygon points="2,-90 36,-10 2,-10" fill="#f8fafc"/>'
                   '<polygon points="-3,-78 -3,-12 -30,-12" fill="#e2e8f0"/></g>')

    if 'wolf' in f:
        out.append(f'<polygon points="540,{HEIGHT} 556,430 600,414 670,418 720,440 760,{HEIGHT}" fill="#0b1220"/>')
        wolf = [(0.95, 1.0), (0.99, 0.86), (0.93, 0.72), (0.86, 0.74), (0.80, 0.62), (0.72, 0.47), (0.63, 0.33),
                (0.56, 0.22), (0.53, 0.12), (0.51, 0.02), (0.47, 0.08), (0.42, 0.02), (0.34, -0.02), (0.22, -0.10),
                (0.21, -0.06), (0.30, 0.05), (0.34, 0.13), (0.36, 0.24), (0.38, 0.40), (0.37, 0.58), (0.35, 0.78),
                (0.32, 0.98), (0.41, 1.0), (0.44, 0.84), (0.50, 0.76), (0.57, 0.90), (0.55, 1.0)]
        size, wx, wy = 120, 585, 418 - 120
        pts = ' '.join(f'{wx + px * size * 0.85:.1f},{wy + py * size:.1f}' for px, py in wolf)
        out.append(f'<polygon points="{pts}" fill="#07040a"/>')

    if 'birds' in f:
        for _ in range(7):
            x, y, s = rng.uniform(80, 700), rng.uniform(60, 200), rng.uniform(6, 12)
            out.append(f'<path d="M{x - s:.0f} {y:.0f} q {s / 2:.0f} -{s / 2:.0f} {s:.0f} 0 q {s / 2:.0f} -{s / 2:.0f} {s:.0f} 0" '
                       'stroke="#0f172a" stroke-width="2" fill="none"/>')

    if 'rain' in f:
        for _ in range(140):
            x, y = rng.uniform(0, WIDTH), rng.uniform(0, HEIGHT)
            out.append(f'<line x1="{x:.0f}" y1="{y:.0f}" x2="{x - 6:.0f}" y2="{y + 18:.0f}" stroke="#cbd5e1" stroke-opacity="0.35"/>')
    if 'snow' in f:
        for _ in range(120):
            out.append(f'<circle cx="{rng.uniform(0, WIDTH):.0f}" cy="{rng.uniform(0, HEIGHT):.0f}" r="{rng.uniform(1, 3):.1f}" '
                       'fill="#fff" opacity="0.8"/>')

    out.append('</svg>')
    return ''.join(out)


def svg_data_uri(text: str, seed: int = 42) -> str:
    svg = build_svg(text, seed).encode('utf-8')
    return 'data:image/svg+xml;base64,' + base64.b64encode(svg).decode('ascii')
