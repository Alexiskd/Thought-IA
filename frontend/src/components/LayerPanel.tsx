import { useEffect, useRef } from 'react';
import { layerQueue } from '../lib/layerQueue';
import type { Layer } from '../lib/scene';

const STATUS: Record<string, string> = { queued: 'En file', loading: 'Génération…', ready: 'Prêt', error: 'Échec' };

function Thumb({ layer, version }: { layer: Layer; version: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current?.getContext('2d');
    if (!g) return;
    g.clearRect(0, 0, 64, 64);
    const a = layerQueue.assets.get(layer.key);
    if (a?.status !== 'ready' || !a.image || !a.width || !a.height) return;
    const s = layer.kind === 'background' ? Math.max(64 / a.width, 64 / a.height) : Math.min(60 / a.width, 60 / a.height);
    const w = a.width * s, h = a.height * s;
    g.drawImage(a.image, (64 - w) / 2, (64 - h) / 2, w, h);
  }, [layer.key, layer.kind, version]);
  return <canvas ref={ref} width={64} height={64} className="layer-thumb" />;
}

interface Props {
  layers: Layer[];
  version: number;
  selected: string | null;
  onSelect: (id: string) => void;
  onToggle: (id: string) => void;
  onReseed: (id: string) => void;
  onReset: () => void;
}

export function LayerPanel({ layers, version, selected, onSelect, onToggle, onReseed, onReset }: Props) {
  const pending = layerQueue.pending;
  const wait = Math.ceil(layerQueue.waitMs / 1000);
  // Du premier plan vers le décor, comme dans un logiciel de dessin.
  const ordered = [...layers].reverse();
  return (
    <aside className="layers">
      <header>
        <strong>Calques</strong>
        <span className="muted">{layers.length ? `${layers.length}` : ''}</span>
        <div className="spacer" />
        <button type="button" className="ghost small" onClick={onReset} disabled={!layers.length}>Réinitialiser</button>
      </header>
      <p className="queue-info">
        {pending ? `${pending} en génération${wait > 0 ? ` · prochain dans ${wait} s` : ''}` : layers.length ? 'Tous les calques sont prêts' : 'Écrivez : chaque nom ajoute un calque'}
      </p>
      <ol>
        {ordered.map((l) => {
          const a = layerQueue.assets.get(l.key);
          const status = l.hidden ? 'hidden' : a?.status ?? 'queued';
          return (
            <li key={l.id} className={`layer-row ${selected === l.id ? 'is-selected' : ''} ${l.hidden ? 'is-hidden' : ''}`} onClick={() => onSelect(l.id)}>
              <Thumb layer={l} version={version} />
              <div className="layer-info">
                <b>{l.kind === 'background' ? 'Décor' : l.label}</b>
                <span className={`chip chip-${status}`}>{l.hidden ? 'Masqué' : STATUS[status]}</span>
              </div>
              <div className="layer-actions" onClick={(e) => e.stopPropagation()}>
                <button type="button" title={l.hidden ? 'Afficher' : 'Masquer'} onClick={() => onToggle(l.id)}>{l.hidden ? '◌' : '●'}</button>
                <button type="button" title="Nouvelle version" onClick={() => onReseed(l.id)}>↻</button>
                {a?.status === 'error' && (
                  <button type="button" title="Réessayer" onClick={() => layerQueue.retry(l.key)}>!</button>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      <p className="muted tip">Glissez un objet pour le déplacer, molette pour le redimensionner.</p>
    </aside>
  );
}
