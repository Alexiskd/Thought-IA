/**
 * Composition d'une scène à calques sur un canvas 2D.
 * Partagé par l'aperçu live, les vignettes de la timeline et le lecteur vidéo.
 */
import { layerQueue } from './layerQueue';
import type { Layer } from './scene';

export interface HitBox { id: string; x: number; y: number; w: number; h: number }

export interface DrawOptions {
  /** Avancement du plan (0 -> 1) pour l'animation de parallaxe ; absent = image fixe. */
  t?: number;
  selected?: string | null;
  /** Afficher les silhouettes des calques en attente. */
  placeholders?: boolean;
}

const SKY: Record<string, [string, string, string]> = {
  default: ['#334155', '#64748b', '#94a3b8'],
  sunset: ['#1e1b4b', '#a21caf', '#fb923c'],
  dawn: ['#312e81', '#db2777', '#fbcfe8'],
  night: ['#020617', '#0f0a2e', '#312e81'],
  day: ['#1d4ed8', '#60a5fa', '#bae6fd'],
  sunny: ['#1d4ed8', '#60a5fa', '#bae6fd'],
  rain: ['#1f2937', '#374151', '#6b7280'],
  storm: ['#111827', '#1f2937', '#4b5563'],
  snow: ['#64748b', '#cbd5e1', '#f1f5f9'],
  fog: ['#64748b', '#94a3b8', '#e2e8f0'],
};

const GRADE: Record<string, [string, GlobalCompositeOperation]> = {
  sunset: ['rgba(255,140,60,0.16)', 'soft-light'],
  dawn: ['rgba(255,150,200,0.14)', 'soft-light'],
  night: ['rgba(30,40,120,0.32)', 'multiply'],
  storm: ['rgba(40,50,70,0.25)', 'multiply'],
  fog: ['rgba(230,235,245,0.18)', 'screen'],
};

function sky(moods: string[]) {
  for (const m of moods) if (SKY[m]) return SKY[m];
  return SKY.default;
}

function drawPlaceholderBg(g: CanvasRenderingContext2D, W: number, H: number, moods: string[]) {
  const [a, b, c] = sky(moods);
  const gr = g.createLinearGradient(0, 0, 0, H * 0.62);
  gr.addColorStop(0, a);
  gr.addColorStop(0.6, b);
  gr.addColorStop(1, c);
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(15,23,42,0.85)';
  g.fillRect(0, H * 0.62, W, H * 0.38);
}

function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export function drawScene(
  g: CanvasRenderingContext2D,
  W: number,
  H: number,
  layers: Layer[],
  moods: string[],
  opts: DrawOptions = {},
): HitBox[] {
  const t = opts.t;
  const anim = t !== undefined;
  const hits: HitBox[] = [];
  g.save();
  g.clearRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;

  const bgLayer = layers.find((l) => l.kind === 'background');
  const bgAsset = bgLayer && !bgLayer.hidden ? layerQueue.assets.get(bgLayer.key) : undefined;
  if (bgAsset?.status === 'ready' && bgAsset.image && bgAsset.width && bgAsset.height) {
    const zoom = anim ? 1 + 0.07 * t! : 1;
    const s = Math.max(W / bgAsset.width, H / bgAsset.height) * zoom;
    const w = bgAsset.width * s, h = bgAsset.height * s;
    g.drawImage(bgAsset.image, (W - w) / 2 - (anim ? (t! - 0.5) * W * 0.02 : 0), (H - h) / 2, w, h);
  } else {
    drawPlaceholderBg(g, W, H, moods);
    if (opts.placeholders && bgLayer && !bgLayer.hidden) {
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.font = `600 ${Math.round(H * 0.035)}px Inter, system-ui, sans-serif`;
      g.textAlign = 'center';
      g.fillText(bgAsset?.status === 'loading' ? 'Génération du décor…' : 'Décor en file…', W / 2, H * 0.32);
    }
  }

  for (const l of layers) {
    if (l.kind !== 'object' || l.hidden) continue;
    const a = layerQueue.assets.get(l.key);
    const n = Math.max(1, l.count);
    for (let k = 0; k < n; k++) {
      const off = k - (n - 1) / 2;
      const var_ = 1 - 0.1 * Math.abs(off);
      const hPx = l.scale * H * var_;
      const ready = a?.status === 'ready' && a.image && a.width && a.height;
      const wPx = ready ? hPx * (a!.width! / a!.height!) : hPx * 0.75;
      let cx = (l.x + off * 0.09) * W;
      let by = (l.y - Math.abs(off) * 0.02) * H;
      if (anim) {
        cx += (l.depth - 1) * W * 0.025 * (t! - 0.5) * 2;
        if (l.depth === 0) { cx += W * 0.05 * t!; by -= H * 0.015 * Math.sin(t! * Math.PI); }
      }
      const x = cx - wPx / 2, y = by - hPx;
      if (ready) {
        if (l.depth > 0) {
          const sh = g.createRadialGradient(cx, by, 0, cx, by, wPx * 0.45);
          sh.addColorStop(0, 'rgba(0,0,0,0.35)');
          sh.addColorStop(1, 'rgba(0,0,0,0)');
          g.save();
          g.translate(cx, by);
          g.scale(1, 0.12);
          g.translate(-cx, -by);
          g.fillStyle = sh;
          g.fillRect(cx - wPx / 2, by - wPx / 2, wPx, wPx);
          g.restore();
        }
        g.save();
        if (a!.opaque) g.globalCompositeOperation = 'multiply';
        g.drawImage(a!.image!, x, y, wPx, hPx);
        g.restore();
      } else if (opts.placeholders) {
        g.save();
        g.fillStyle = 'rgba(139,92,246,0.14)';
        g.strokeStyle = 'rgba(196,181,253,0.7)';
        g.setLineDash([8, 6]);
        g.lineWidth = 2;
        rr(g, x, y, wPx, hPx, 14);
        g.fill();
        g.stroke();
        if (k === 0) {
          g.fillStyle = 'rgba(255,255,255,0.85)';
          g.font = `600 ${Math.max(11, Math.round(H * 0.024))}px Inter, system-ui, sans-serif`;
          g.textAlign = 'center';
          g.fillText(l.label, cx, y + hPx / 2, wPx * 1.6);
          g.font = `500 ${Math.max(10, Math.round(H * 0.019))}px Inter, system-ui, sans-serif`;
          g.fillStyle = 'rgba(255,255,255,0.6)';
          g.fillText(a?.status === 'loading' ? 'génération…' : a?.status === 'error' ? 'échec' : 'en file', cx, y + hPx / 2 + H * 0.03);
        }
        g.restore();
      }
      if (k === 0) {
        const half = wPx / 2 + ((n - 1) / 2) * 0.09 * W;
        hits.push({ id: l.id, x: cx - off * 0.09 * W - half, y, w: half * 2, h: hPx });
      }
    }
  }

  for (const m of moods) {
    const gr = GRADE[m];
    if (!gr) continue;
    g.save();
    g.globalCompositeOperation = gr[1];
    g.fillStyle = gr[0];
    g.fillRect(0, 0, W, H);
    g.restore();
  }

  const phase = anim ? t! : 0;
  if (moods.includes('rain') || moods.includes('storm')) {
    g.save();
    g.strokeStyle = 'rgba(203,213,225,0.35)';
    g.lineWidth = 1.2;
    for (let i = 0; i < 160; i++) {
      const x = ((i * 97.3) % W + phase * 400) % W;
      const y = ((i * 53.7) % H + phase * H * 3) % H;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x - 5, y + 16);
      g.stroke();
    }
    g.restore();
  }
  if (moods.includes('snow')) {
    g.save();
    g.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 140; i++) {
      const x = ((i * 89.1) % W + Math.sin(phase * 6 + i) * 8) % W;
      const y = ((i * 41.3) % H + phase * H * 0.6) % H;
      g.beginPath();
      g.arc(x, y, 1 + (i % 3), 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  if (opts.selected) {
    const hb = hits.find((h) => h.id === opts.selected);
    if (hb) {
      g.save();
      g.strokeStyle = '#a78bfa';
      g.setLineDash([6, 5]);
      g.lineWidth = 2;
      g.strokeRect(hb.x - 4, hb.y - 4, hb.w + 8, hb.h + 8);
      g.restore();
    }
  }
  g.restore();
  return hits;
}
