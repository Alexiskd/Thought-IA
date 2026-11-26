## Génération de formes mathématiques par IA

L'endpoint `POST /api/generate/` (body JSON `{"prompt": "..."}`) appelle un modèle
de génération d'images et renvoie l'image en base64.

Configurer la clé du fournisseur :
```bash
export OPENAI_API_KEY="sk-..."
```

Mode démo sans clé : `GET /api/generate/demo/?sides=6` renvoie un polygone SVG
généré mathématiquement côté serveur.
