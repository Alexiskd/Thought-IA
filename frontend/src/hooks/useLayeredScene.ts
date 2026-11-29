import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { layerQueue } from '../lib/layerQueue';
import { buildScene, parseParts, parseStory, type Override, type Scene, type StyleId } from '../lib/scene';
import { committedText, splitSentences } from '../lib/text';
import { useIsIdle } from './useLiveImage';

/** Abonnement à la file : re-rendu à chaque calque prêt / en cours. */
export function useQueueVersion() {
  return useSyncExternalStore(layerQueue.subscribe, layerQueue.getVersion);
}

function useOverrides() {
  const [overrides, setOverrides] = useState<Record<string, Override>>({});
  const update = useCallback((id: string, fn: (o: Override) => Override) => {
    setOverrides((all) => ({ ...all, [id]: fn(all[id] ?? {}) }));
  }, []);
  return {
    overrides,
    move: (id: string, dx: number, dy: number) =>
      update(id, (o) => ({ ...o, dx: (o.dx ?? 0) + dx, dy: (o.dy ?? 0) + dy })),
    resize: (id: string, f: number) =>
      update(id, (o) => ({ ...o, scale: Math.min(4, Math.max(0.2, (o.scale ?? 1) * f)) })),
    reseed: (id: string) => update(id, (o) => ({ ...o, reseed: (o.reseed ?? 0) + 1 })),
    toggle: (id: string) => update(id, (o) => ({ ...o, hidden: !o.hidden })),
    reset: () => setOverrides({}),
  };
}

/**
 * Mode Image gratuit : la scène est recalculée à chaque mot terminé.
 * Seuls les calques nouveaux ou modifiés partent en génération.
 */
export function useLayeredScene(text: string, enabled: boolean, seed: number, style: StyleId) {
  const idle = useIsIdle(text, 700);
  const target = idle ? text.trim() : committedText(text);
  const ov = useOverrides();
  const parts = useMemo(() => parseParts(target), [target]);
  const scene = useMemo(() => buildScene(parts, seed, style, ov.overrides), [parts, seed, style, ov.overrides]);
  useEffect(() => {
    if (enabled) layerQueue.want(scene.layers);
  }, [scene, enabled]);
  const version = useQueueVersion();
  return { scene, version, ...ov };
}

export interface FreeShot { index: number; text: string; scene: Scene }

/**
 * Mode Vidéo gratuit : chaque phrase terminée devient un plan à calques.
 * Une phrase sans décor / ambiance / sujet reprend ceux de la précédente (continuité).
 */
export function useFreeStory(text: string, enabled: boolean, seed: number, style: StyleId) {
  const idle = useIsIdle(text, 700);
  const { done, current } = useMemo(() => splitSentences(text), [text]);
  const currentTarget = idle ? current : committedText(current);
  const doneKey = done.join('\u0000');

  const shots = useMemo<FreeShot[]>(() => {
    const parts = parseStory(done);
    return parts.map((p, index) => ({ index, text: done[index], scene: buildScene(p, seed, style) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doneKey, seed, style]);

  const preview = useMemo<Scene>(() => {
    if (!currentTarget) return shots.length ? shots[shots.length - 1].scene : { layers: [], moods: [] };
    const parts = parseStory([...done, currentTarget]);
    return buildScene(parts[parts.length - 1], seed, style);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTarget, doneKey, seed, style, shots]);

  useEffect(() => {
    if (!enabled) return;
    layerQueue.want([...preview.layers, ...shots.flatMap((s) => s.scene.layers)]);
  }, [preview, shots, enabled]);

  const version = useQueueVersion();
  return { shots, preview, version };
}
