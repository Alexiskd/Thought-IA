import { useEffect, useRef, useState } from 'react';
import type { FreeShot } from '../hooks/useLayeredScene';
import { layerQueue } from '../lib/layerQueue';
import { drawScene } from '../lib/render';
import { SceneCanvas } from './SceneCanvas';

const SHOT_MS = 4500;
const FADE_MS = 700;

function shotReady(s: FreeShot) {
  return s.scene.layers.every((l) => l.hidden || layerQueue.assets.get(l.key)?.status === 'ready');
}

export function FreeTimeline({ shots, version, onPlay, onReset }: {
  shots: FreeShot[]; version: number; onPlay: () => void; onReset: () => void;
}) {
  const ready = shots.filter(shotReady).length;
  return (
    <section className="timeline">
      <header>
        <strong>Plans</strong>
        <span className="muted">
          {shots.length ? `${ready}/${shots.length} complets` : 'Terminez une phrase par un point pour créer un plan'}
        </span>
        <div className="spacer" />
        <button type="button" className="ghost" onClick={onReset} disabled={!shots.length}>Nouvelle histoire</button>
        <button type="button" className="primary" onClick={onPlay} disabled={!shots.length}>▶ Lire la vidéo</button>
      </header>
      <ol>
        {shots.map((s) => (
          <li key={`${s.index}-${s.text}`} className={`shot ${shotReady(s) ? 'shot-completed' : 'shot-in_progress'}`}>
            <div className="thumb">
              <SceneCanvas scene={s.scene} version={version} width={300} height={200} placeholders={false} />
              <span className="shot-n">Plan {s.index + 1}</span>
            </div>
            <p title={s.text}>{s.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Lecture animée (parallaxe des calques) et export WebM, entièrement dans le navigateur. */
export function FreeStoryPlayer({ shots, onClose }: { shots: FreeShot[]; onClose: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [run, setRun] = useState(0);
  const [index, setIndex] = useState(0);
  const [ended, setEnded] = useState(false);
  const [recording, setRecording] = useState(false);
  const [download, setDownload] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);

  useEffect(() => {
    const c = ref.current;
    const g = c?.getContext('2d');
    if (!c || !g || !shots.length) return;
    setEnded(false);
    const start = performance.now();
    let raf = 0;
    const total = shots.length * SHOT_MS;
    let shown = -1;
    const frame = (now: number) => {
      const el = Math.max(0, now - start);
      if (el >= total) {
        setEnded(true);
        recorder.current?.stop();
        return;
      }
      const i = Math.floor(el / SHOT_MS);
      const t = (el % SHOT_MS) / SHOT_MS;
      if (i !== shown) {
        shown = i;
        setIndex(i);
      }
      drawScene(g, c.width, c.height, shots[i].scene.layers, shots[i].scene.moods, { t });
      const left = SHOT_MS - (el % SHOT_MS);
      if (left < FADE_MS && i + 1 < shots.length) {
        const off = document.createElement('canvas');
        off.width = c.width;
        off.height = c.height;
        const og = off.getContext('2d')!;
        drawScene(og, c.width, c.height, shots[i + 1].scene.layers, shots[i + 1].scene.moods, { t: 0 });
        g.save();
        g.globalAlpha = 1 - left / FADE_MS;
        g.drawImage(off, 0, 0);
        g.restore();
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [shots, run]);

  const record = () => {
    const c = ref.current;
    if (!c) return;
    setError(null);
    setDownload(null);
    try {
      const stream = c.captureStream(30);
      const chunks: Blob[] = [];
      const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
      const rec = new MediaRecorder(stream, { mimeType: mime });
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.onstop = () => {
        setRecording(false);
        recorder.current = null;
        setDownload(URL.createObjectURL(new Blob(chunks, { type: 'video/webm' })));
      };
      recorder.current = rec;
      rec.start();
      setRecording(true);
      setRun((r) => r + 1);
    } catch {
      setError("Export impossible dans ce navigateur (images non lisibles).");
    }
  };

  return (
    <div className="player">
      <canvas ref={ref} width={1200} height={800} />
      {shots[index] && !ended && <div className="player-caption">{shots[index].text}</div>}
      <div className="player-progress">
        {shots.map((s, i) => (
          <span key={`${i}-${s.text}`} className={ended || i < index ? 'done' : i === index ? 'now' : ''} />
        ))}
      </div>
      <div className="player-bar">
        {ended && <button type="button" className="ghost" onClick={() => setRun((r) => r + 1)}>↺ Rejouer</button>}
        <button type="button" className="primary" onClick={record} disabled={recording}>
          {recording ? '● Enregistrement…' : '⬇ Exporter en vidéo'}
        </button>
        {download && <a className="ghost link" href={download} download="thought-ia.webm">Télécharger la vidéo</a>}
        {error && <span className="err">{error}</span>}
      </div>
      <button type="button" className="player-close" onClick={onClose} aria-label="Fermer">✕</button>
    </div>
  );
}
