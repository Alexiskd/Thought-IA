# Thought IA

> Vous tapez. L'image prend forme.

Application web de génération **en direct** :
- **Mode Image** — chaque mot tapé relance la génération d'une image.
- **Mode Vidéo** — chaque phrase terminée devient un plan vidéo ; les plans
  s'enchaînent pour former l'histoire.

Fonctionne **sans clé** en mode démo (scènes illustrées générées localement),
et avec [fal.ai](https://fal.ai) dès qu'une clé `FAL_KEY` est fournie.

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
