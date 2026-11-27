# Thought IA — fonctionnement

## Mode Image : un mot = une image

1. Le frontend observe la barre de saisie. Un rendu part quand un mot est
   terminé (espace ou ponctuation) ou quand l'utilisateur s'arrête 0,7 s.
2. `POST /api/live/image/` `{text, seed}` → `{image, seed, provider, latency_ms}`.
3. La seed reste fixe : l'image **évolue** d'un mot à l'autre au lieu de changer
   complètement. « Nouvelle variation » tire une autre seed.
4. Les réponses arrivées dans le désordre sont ignorées (le dernier texte gagne)
   et chaque couple texte + seed n'est rendu qu'une fois (cache navigateur).

## Mode Vidéo : une phrase = un plan

1. L'aperçu live suit la phrase en cours.
2. Dès qu'une phrase se termine (`.`, `!`, `?`), `POST /api/shots/` crée un plan
   avec : la phrase, le contexte (phrases précédentes) et l'image live de la
   phrase comme **image de départ** (continuité visuelle).
3. Le backend met le plan en file chez fal.ai (image-to-video) et stocke les URLs
   de suivi côté serveur. Le frontend interroge `GET /api/shots/<id>/` toutes les 2 s.
4. Modifier une phrase invalide son plan et les suivants ; ils sont relancés.
5. « Lire la vidéo » enchaîne les plans prêts dans l'ordre.

## Fournisseurs

| Variable | Défaut | Rôle |
|---|---|---|
| `FAL_KEY` | vide | Clé fal.ai. Vide = **mode démo** (scènes SVG par mots-clés, plans fixes animés) |
| `FAL_IMAGE_MODEL` | `fal-ai/flux/schnell` | Modèle image (appel synchrone, `sync_mode`) |
| `FAL_IMAGE_STEPS` | `4` | Étapes de débruitage (moins = plus rapide) |
| `FAL_VIDEO_MODEL` | `fal-ai/ltx-video/image-to-video` | Modèle vidéo (file d'attente) |
| `PROMPT_STYLE` | `cinematic lighting, …` | Suffixe de style ajouté aux prompts |

## API

| Méthode | Route | Description |
|---|---|---|
| GET | `/api/config/` | Fournisseur actif (`fal` ou `demo`) |
| POST | `/api/live/image/` | Image pour le texte tapé |
| GET | `/api/live/image/demo/?text=…&seed=…` | Scène SVG de démo |
| POST | `/api/shots/` | Crée un plan vidéo |
| GET | `/api/shots/<id>/` | État du plan (met à jour depuis fal.ai) |

## Coûts et limites

- Un rendu par mot : une phrase de 12 mots ≈ 12 images. Le cache et le
  throttling (`THROTTLE_IMAGE`, `THROTTLE_SHOTS`) limitent la facture.
- Les clés ne quittent jamais le serveur ; les URLs de suivi fal.ai ne viennent
  jamais du client.
- Pistes : crédits Stripe par utilisateur, WebSocket temps réel (< 100 ms),
  export MP4 unique (assemblage ffmpeg), modèle vidéo en flux continu sur GPU dédié.
