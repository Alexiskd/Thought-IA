/**
 * Génération d'images gratuite, sans clé : Pollinations.ai (modèle FLUX).
 * L'appel part du navigateur : la limite de débit s'applique à chaque visiteur,
 * pas au serveur. Les calques d'objets sont détourés localement (fond blanc retiré).
 */
import type { Layer } from './scene';

const BASE = 'https://image.pollinations.ai/prompt/';

export function imageUrl(layer: Pick<Layer, 'prompt' | 'seed' | 'width' | 'height'>, model = 'flux') {
  const q = new URLSearchParams({
    width: String(layer.width),
    height: String(layer.height),
    seed: String(layer.seed),
    model,
    nologo: 'true',
    private: 'true',
  });
  return `${BASE}${encodeURIComponent(layer.prompt)}?${q.toString()}`;
}

export class HttpError extends Error {
  constructor(public status: number) {
    super(`HTTP ${status}`);
  }
}

export interface LoadedImage {
  image: CanvasImageSource;
  width: number;
  height: number;
  /** Vrai si l'image n'a pas pu être lue pixel par pixel (pas de détourage possible). */
  opaque: boolean;
}

function loadImg(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image illisible'));
    img.src = url;
  });
}

/** Retire le fond blanc par remplissage depuis les bords, puis recadre sur le sujet. */
export function cutout(src: ImageBitmap | HTMLImageElement): HTMLCanvasElement {
  const w = src.width;
  const h = src.height;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(src, 0, 0);
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  const bgLike = (i: number) => {
    const r = d[i], gg = d[i + 1], b = d[i + 2];
    const mn = Math.min(r, gg, b), mx = Math.max(r, gg, b);
    return mn > 218 && mx - mn < 30;
  };
  const removed = new Uint8Array(w * h);
  const stack: number[] = [];
  for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1);
  while (stack.length) {
    const p = stack.pop()!;
    if (removed[p] || !bgLike(p * 4)) continue;
    removed[p] = 1;
    const x = p % w;
    if (x > 0) stack.push(p - 1);
    if (x < w - 1) stack.push(p + 1);
    if (p >= w) stack.push(p - w);
    if (p < w * (h - 1)) stack.push(p + w);
  }
  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let p = 0; p < w * h; p++) {
    const x = p % w, y = (p / w) | 0;
    if (removed[p]) {
      d[p * 4 + 3] = 0;
      continue;
    }
    // bord adouci : pixel clair voisin d'une zone retirée
    const edge = (x > 0 && removed[p - 1]) || (x < w - 1 && removed[p + 1]) || (p >= w && removed[p - w]) || (p < w * (h - 1) && removed[p + w]);
    if (edge) {
      const lum = (d[p * 4] + d[p * 4 + 1] + d[p * 4 + 2]) / 3;
      d[p * 4 + 3] = lum > 200 ? 110 : 200;
    }
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  g.putImageData(img, 0, 0);
  if (maxX < 0) return c; // tout a été retiré : on garde l'image telle quelle
  const cw = maxX - minX + 1, ch = maxY - minY + 1;
  const out = document.createElement('canvas');
  out.width = cw;
  out.height = ch;
  out.getContext('2d')!.drawImage(c, minX, minY, cw, ch, 0, 0, cw, ch);
  return out;
}

export async function loadLayer(layer: Layer, model = 'flux'): Promise<LoadedImage> {
  const url = imageUrl(layer, model);
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), 120_000);
  try {
    let res: Response;
    try {
      res = await fetch(url, { signal: ctrl.signal });
    } catch (e) {
      if (ctrl.signal.aborted) throw new Error('délai dépassé');
      // CORS ou réseau : on tente un simple <img> (pas de détourage possible)
      const img = await loadImg(url);
      return { image: img, width: img.naturalWidth, height: img.naturalHeight, opaque: true };
    }
    if (!res.ok) throw new HttpError(res.status);
    const blob = await res.blob();
    const bmp = await createImageBitmap(blob);
    if (layer.cutout) {
      const c = cutout(bmp);
      return { image: c, width: c.width, height: c.height, opaque: false };
    }
    return { image: bmp, width: bmp.width, height: bmp.height, opaque: false };
  } finally {
    window.clearTimeout(timer);
  }
}
