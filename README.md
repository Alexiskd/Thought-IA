# Thought IA

Projet full-stack :
- **backend/** : API Django (Django REST Framework)
- **frontend/** : application React (Vite + TypeScript)

## Démarrage rapide

### Backend
```bash
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```
API disponible sur http://localhost:8000/api/health/

### Frontend
```bash
cd frontend
npm install
npm run dev
```
App disponible sur http://localhost:5173
