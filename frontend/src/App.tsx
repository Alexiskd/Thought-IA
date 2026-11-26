import { useState } from 'react';

const IDEES = [
  'Un théorème de Pythagore illustré',
  'Une fractale de Mandelbrot colorée',
  'Un tore en 3D avec lignes de niveau',
  'La suite de Fibonacci en spirale dorée',
];

export default function App() {
  const [prompt, setPrompt] = useState('');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function generer() {
    if (!prompt.trim()) return;
    setLoading(true);
    setError(null);
    setImageUrl(null);
    try {
      const res = await fetch('/api/generate/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur inconnue');
      if (data.image_base64) {
        setImageUrl('data:image/png;base64,' + data.image_base64);
      } else {
        setImageUrl(data.image_url);
      }
    } catch (e: any) {
      setError(e.message || 'Erreur réseau');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="container">
      <h1>Thought IA — Génération de formes mathématiques</h1>

      <div className="idees">
        {IDEES.map((idee) => (
          <button key={idee} onClick={() => setPrompt(idee)}>{idee}</button>
        ))}
      </div>

      <textarea
        rows={2}
        placeholder="Décrivez la forme mathématique à générer…"
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
      />

      <button className="cta" onClick={generer} disabled={loading || !prompt.trim()}>
        {loading ? 'Génération en cours…' : 'Générer'}
      </button>

      {error && <p className="error">{error}</p>}

      {imageUrl && (
        <figure>
          <img src={imageUrl} alt={prompt} />
          <figcaption>{prompt}</figcaption>
        </figure>
      )}

      <details>
        <summary>Mode démo (sans clé API)</summary>
        <p>
          Un polygone SVG généré côté serveur, sans fournisseur d'IA :{' '}
          <a href="/api/generate/demo/?sides=6" target="_blank" rel="noreferrer">
            /api/generate/demo/?sides=6
          </a>
        </p>
      </details>
    </main>
  );
}
