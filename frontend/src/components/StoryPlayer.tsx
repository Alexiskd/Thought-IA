import { useEffect, useState } from 'react';
import type { StoryShot } from '../hooks/useStory';

const STILL_MS = 3500;

/** Lit les plans dans l'ordre ; attend un plan encore en génération. */
export function StoryPlayer({ shots, onClose }: { shots: StoryShot[]; onClose: () => void }) {
  const [idx, setIdx] = useState(0);
  const current = shots[idx];
  const shot = current?.shot;
  const ready = shot?.status === 'COMPLETED';
  const failed = shot?.status === 'FAILED' || !!current?.error;
  const next = () => setIdx((i) => i + 1);

  // Plan fixe (mode démo) ou plan en échec : on avance automatiquement.
  useEffect(() => {
    if (!current) return;
    if (failed) {
      const id = window.setTimeout(next, 600);
      return () => window.clearTimeout(id);
    }
    if (ready && !shot?.video_url) {
      const id = window.setTimeout(next, STILL_MS);
      return () => window.clearTimeout(id);
    }
  }, [idx, ready, failed, current, shot?.video_url]);

  return (
    <div className="player">
      {!current && (
        <div className="player-end">
          <p>Fin de l'histoire</p>
          <div>
            <button type="button" className="primary" onClick={() => setIdx(0)}>↺ Rejouer</button>
            <button type="button" className="ghost" onClick={onClose}>Fermer</button>
          </div>
        </div>
      )}
      {current && ready && shot?.video_url && (
        <video key={shot.id} src={shot.video_url} autoPlay muted playsInline onEnded={next} onError={next} />
      )}
      {current && ready && !shot?.video_url && (
        <img key={`${idx}-still`} src={shot?.still_url || current.keyframe || ''} alt="" className="kenburns" />
      )}
      {current && !ready && !failed && (
        <div className="player-wait">
          {current.keyframe && <img src={current.keyframe} alt="" />}
          <span>Plan {idx + 1} en génération…</span>
        </div>
      )}
      {current && <div className="player-caption">{current.text}</div>}
      <div className="player-progress">
        {shots.map((s, i) => (
          <span key={`${i}-${s.text}`} className={i < idx ? 'done' : i === idx ? 'now' : ''} />
        ))}
      </div>
      <button type="button" className="player-close" onClick={onClose} aria-label="Fermer">✕</button>
    </div>
  );
}
