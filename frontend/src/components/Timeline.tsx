import type { StoryShot } from '../hooks/useStory';

const LABEL: Record<string, string> = {
  IN_QUEUE: 'En file',
  IN_PROGRESS: 'Génération',
  COMPLETED: 'Prêt',
  FAILED: 'Erreur',
};

interface Props {
  shots: StoryShot[];
  ready: number;
  onPlay: () => void;
  onReset: () => void;
}

export function Timeline({ shots, ready, onPlay, onReset }: Props) {
  return (
    <section className="timeline">
      <header>
        <strong>Plans</strong>
        <span className="muted">
          {shots.length ? `${ready}/${shots.length} prêts` : 'Terminez une phrase par un point pour créer un plan'}
        </span>
        <div className="spacer" />
        <button type="button" className="ghost" onClick={onReset} disabled={!shots.length}>Nouvelle histoire</button>
        <button type="button" className="primary" onClick={onPlay} disabled={!ready}>▶ Lire la vidéo</button>
      </header>
      <ol>
        {shots.map((s) => {
          const status = s.error ? 'FAILED' : s.shot?.status ?? 'IN_QUEUE';
          const thumb = s.shot?.still_url || s.keyframe;
          return (
            <li key={`${s.index}-${s.text}`} className={`shot shot-${status.toLowerCase()}`}>
              <div className="thumb">
                {thumb ? <img src={thumb} alt="" /> : <div className="thumb-empty" />}
                <span className="shot-n">Plan {s.index + 1}</span>
              </div>
              <p title={s.text}>{s.text}</p>
              <div className="shot-foot">
                <span className={`chip chip-${status.toLowerCase()}`}>{LABEL[status]}</span>
                {s.shot?.video_url && (
                  <a href={s.shot.video_url} target="_blank" rel="noreferrer">Télécharger</a>
                )}
              </div>
              {(s.error || s.shot?.error) && <small className="err">{s.error || s.shot?.error}</small>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
