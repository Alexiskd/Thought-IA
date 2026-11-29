# Thought IA — fonctionnement

## Moteur « calques gratuits » (par défaut)

100 % gratuit, sans clé API ni inscription : tout se passe dans le navigateur.

1. **Analyse locale** (`src/lib/scene.ts`) : chaque mot terminé met à jour une scène
   - un **décor** (forêt, lac, ville, plage…) + une **ambiance** (coucher de soleil, nuit, pluie, neige…) ;
   - un **calque par objet** nommé après un déterminant (« un loup qui hurle », « deux oiseaux »,
     « une Ferrari rouge »). Les mots inconnus deviennent aussi des calques : rien n'est limité au lexique.
   - placement : « à gauche / à droite », « au loin », « devant », « dans le ciel ».
2. **Génération** (`src/lib/pollinations.ts`) : chaque calque est une vraie image FLUX générée par
   Pollinations.ai (gratuit, sans clé). Les objets sont demandés sur fond blanc puis **détourés** localement.
3. **File** (`src/lib/layerQueue.ts`) : un appel à la fois, décor en priorité, cache permanent
   (un calque déjà généré n'est jamais redemandé), intervalle adaptatif face à la limite de débit
   (le niveau anonyme est limité, environ une image toutes les 15 s par visiteur).
4. **Composition** (`src/lib/render.ts`) : décor + objets par profondeur, ombres au sol,
   étalonnage selon l'ambiance, pluie / neige animées. Les objets se déplacent à la souris
   (molette = taille) ; chaque calque peut être masqué ou régénéré (↻).
5. **Vidéo** : un plan par phrase (décor, ambiance et sujets hérités de la phrase précédente si absents),
   lecture avec parallaxe et fondus, **export WebM** directement depuis le navigateur.

Styles disponibles : Photo, Cinéma, Anime, Aquarelle, 3D, Pixel art.

## Mode 3D (façon Blender)

Onglet **3D** : chaque mot terminé reconstruit la scène 3D en direct (les nouveaux objets apparaissent avec une animation).
Tout est calculé dans le navigateur, sans dépendance ni clé (moteur WebGL maison, `src/lib/model3d/`).

- **Texte -> scène** : même analyse que les calques (décor, ambiance, objets, couleurs, tailles, positions).
  ~120 modèles low-poly construits avec les primitives de Blender (cube, UV sphere, cylindre, cône, pyramide, tore, plan) :
  animaux, personnages, bâtiments, véhicules, nature, mobilier… Un mot inconnu donne un objet « mystère » marqué « ? ».
  « rouge », « doré », « en métal », « géant », « petit », « qui vole » modifient couleur, matériau, taille, hauteur.
- **Décor 3D** : forêt, lac, mer, montagnes, désert, ville, prairie, espace… + ciel, lumière et brouillard selon l'ambiance,
  pluie, neige et étoiles en particules.
- **Interface** : vue 3D avec grille et axes, ombrage Solide / Matériau / Filaire, Outliner (masquer un objet),
  panneau Propriétés (position X/Y/Z en repère Blender Z-haut, rotation, échelle). Glisser = orbite, Maj ou clic droit = panoramique,
  molette = zoom, glisser l'objet sélectionné = le déplacer.
- **Exports** : **script Blender (.py)** qui recrée toute la scène dans Blender (collection « Thought IA », matériaux,
  soleil, ciel, caméra : onglet Scripting > Exécuter), **.obj** (couleurs par sommet) et capture **PNG**.

## Moteur « serveur »

Choisir « Moteur : serveur » pour utiliser l'API Django (mode démo SVG, ou fal.ai avec `FAL_KEY`).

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
