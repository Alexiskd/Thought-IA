import { useEffect, useRef, useState, type PointerEvent as RPointerEvent, type WheelEvent as RWheelEvent } from 'react';
import { drawScene, type HitBox } from '../lib/render';
import type { Scene } from '../lib/scene';

interface Props {
  scene: Scene;
  version: number;
  width?: number;
  height?: number;
  className?: string;
  placeholders?: boolean;
  /** Calques déplaçables à la souris (glisser) et redimensionnables (molette). */
  interactive?: boolean;
  selected?: string | null;
  onSelect?: (id: string | null) => void;
  onMove?: (id: string, dx: number, dy: number) => void;
  onResize?: (id: string, factor: number) => void;
}

export function SceneCanvas({
  scene, version, width = 1200, height = 800, className, placeholders = true,
  interactive = false, selected = null, onSelect, onMove, onResize,
}: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const hits = useRef<HitBox[]>([]);
  const drag = useRef<{ id: string; x: number; y: number } | null>(null);
  const [hover, setHover] = useState(false);

  useEffect(() => {
    const c = ref.current;
    const g = c?.getContext('2d');
    if (!c || !g) return;
    hits.current = drawScene(g, width, height, scene.layers, scene.moods, { placeholders, selected });
  }, [scene, version, width, height, placeholders, selected]);

  const toFrac = (e: RPointerEvent<HTMLCanvasElement> | RWheelEvent<HTMLCanvasElement>) => {
    const r = ref.current!.getBoundingClientRect();
    return { fx: (e.clientX - r.left) / r.width, fy: (e.clientY - r.top) / r.height };
  };
  const hitAt = (fx: number, fy: number) => {
    const px = fx * width, py = fy * height;
    for (let i = hits.current.length - 1; i >= 0; i--) {
      const h = hits.current[i];
      if (px >= h.x && px <= h.x + h.w && py >= h.y && py <= h.y + h.h) return h.id;
    }
    return null;
  };

  if (!interactive) return <canvas ref={ref} width={width} height={height} className={className} />;

  return (
    <canvas
      ref={ref}
      width={width}
      height={height}
      className={className}
      style={{ cursor: drag.current ? 'grabbing' : hover ? 'grab' : 'default', touchAction: 'none' }}
      onPointerDown={(e) => {
        const { fx, fy } = toFrac(e);
        const id = hitAt(fx, fy);
        onSelect?.(id);
        if (id) {
          drag.current = { id, x: fx, y: fy };
          e.currentTarget.setPointerCapture(e.pointerId);
        }
      }}
      onPointerMove={(e) => {
        const { fx, fy } = toFrac(e);
        if (!drag.current) {
          setHover(!!hitAt(fx, fy));
          return;
        }
        onMove?.(drag.current.id, fx - drag.current.x, fy - drag.current.y);
        drag.current = { ...drag.current, x: fx, y: fy };
      }}
      onPointerUp={() => {
        drag.current = null;
      }}
      onWheel={(e) => {
        const { fx, fy } = toFrac(e);
        const id = selected ?? hitAt(fx, fy);
        if (id) onResize?.(id, e.deltaY < 0 ? 1.08 : 1 / 1.08);
      }}
    />
  );
}
