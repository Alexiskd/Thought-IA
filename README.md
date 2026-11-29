# Thought IA

> Vous tapez. L'image prend forme.

Application web de génération **en direct** :
- **Mode Image** — chaque mot tapé relance la génération d'une image.
- **Mode Vidéo** — chaque phrase terminée devient un plan vidéo ; les plans
  s'enchaînent pour former l'histoire.
- **Mode 3D** — modélisation façon Blender pilotée par le texte, rafraîchie à chaque mot,
  avec export d'un script Blender (.py) et d'un .obj.

Par défaut, **100 % gratuit et sans clé** : chaque nom tapé ajoute un **calque**
(vraie image IA générée via Pollinations.ai, détourée et composée dans le navigateur).
Un moteur « serveur » reste disponible (démo, ou [fal.ai](https://fal.ai) avec `FAL_KEY`).

- **backend/** : API Django (Django REST Framework)
- **frontend/** : application React (Vite + TypeScript)
- **docs/thought-ia.md** : fonctionnement détaillé, API, variables d'environnement

## Démarrage rapide

### Backend
```bash
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env            # facultatif : ajoutez FAL_KEY pour la vraie IA
export $(grep -v '^#' .env | xargs)
python manage.py migrate
python manage.py runserver
```
API disponible sur http://localhost:8000/api/health/ — tests : `python manage.py test api`

### Frontend
```bash
cd frontend
npm install
npm run dev
```
App disponible sur http://localhost:5173

## Déploiement (Render)

`render.yaml` décrit l'API (`thought-ia-api`) et le site statique (`thought-ia`).
Renseignez `FAL_KEY` et `CORS_ALLOWED_ORIGINS` sur l'API, `VITE_API_URL` sur le site.

## Historique

Les routes de la première version (formes mathématiques : `/api/generate/` et
`/api/generate/demo/`) sont conservées — voir `docs/generation-formes.md`.
