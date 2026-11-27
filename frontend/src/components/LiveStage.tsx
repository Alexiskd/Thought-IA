import { useEffect, useState, type ReactNode } from 'react';

interface Props {
  image: string | null;
  pending: boolean;
  latency: number | null;
  error: string | null;
  placeholder: string;
  badge: string;
  children?: ReactNode;
}

/** Zone d'aperçu : fondu « débruitage » entre deux rendus successifs. */
export function LiveStage({ image, pending, latency, error, placeholder, badge, children }: Props) {
  const [layers, setLayers] = useState<string[]>([]);

  useEffect(() => {
    if (!image) {
      setLayers([]);
      return;
    }
    setLayers((prev) => (prev[prev.length - 1] === image ? prev : [...prev, image].slice(-2)));
  }, [image]);

  return (
    <section className={`stage ${pending ? 'is-pending' : ''}`}>
      {layers.map((src, i) => (
        <img key={src} src={src} alt="" className={i === layers.length - 1 ? 'layer reveal' : 'layer'} />
      ))}
      {!image && <div className="stage-empty"><span>{placeholder}</span></div>}
      <div className="noise" />

      <div className="badge badge-tl">
        <span className="dot" /> {badge}
      </div>
      {latency !== null && image && (
        <div className="badge badge-tr">⚡ rendu · {latency} ms</div>
      )}
      {pending && <div className="badge badge-bl">Débruitage…</div>}
      {error && <div className="badge badge-error">{error}</div>}
      {children}
    </section>
  );
}
