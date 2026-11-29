import { useCallback, useMemo, useState } from 'react';
import { buildScene3D, type Override3D } from '../lib/model3d/scene3d';
import { parseParts } from '../lib/scene';
import { committedText } from '../lib/text';
import { useIsIdle } from './useLiveImage';

/** Mode 3D : la scène est reconstruite à chaque mot terminé (rafraîchissement live). */
export function useScene3D(text: string, seed: number) {
  const idle = useIsIdle(text, 700);
  const target = idle ? text.trim() : committedText(text);
  const [overrides, setOverrides] = useState<Record<string, Override3D>>({});
  const parts = useMemo(() => parseParts(target), [target]);
  const scene = useMemo(() => buildScene3D(parts, seed, overrides), [parts, seed, overrides]);

  // Les copies (« deux loups ») partagent les réglages de l'objet d'origine.
  const update = useCallback((id: string, fn: (o: Override3D) => Override3D) => {
    const base = id.split('~')[0];
    setOverrides((all) => ({ ...all, [base]: fn(all[base] ?? {}) }));
  }, []);

  return {
    scene,
    target,
    move: (id: string, dx: number, dz: number) => update(id, (o) => ({ ...o, dx: (o.dx ?? 0) + dx, dz: (o.dz ?? 0) + dz })),
    lift: (id: string, dy: number) => update(id, (o) => ({ ...o, dy: Math.max(-2, (o.dy ?? 0) + dy) })),
    rotate: (id: string, d: number) => update(id, (o) => ({ ...o, yaw: (o.yaw ?? 0) + d })),
    resize: (id: string, f: number) => update(id, (o) => ({ ...o, scale: Math.min(8, Math.max(0.1, (o.scale ?? 1) * f)) })),
    toggle: (id: string) => update(id, (o) => ({ ...o, hidden: !o.hidden })),
    reset: () => setOverrides({}),
  };
}
