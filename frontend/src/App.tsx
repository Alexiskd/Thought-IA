import { useEffect, useState } from 'react';

export default function App() {
  const [status, setStatus] = useState<string>('Chargement...');

  useEffect(() => {
    fetch('/api/health/')
      .then((res) => res.json())
      .then((data) => setStatus(data.status))
      .catch(() => setStatus('Backend indisponible'));
  }, []);

  return (
    <main style={{ fontFamily: 'sans-serif', padding: '2rem' }}>
      <h1>Thought IA</h1>
      <p>Statut du backend : {status}</p>
    </main>
  );
}
