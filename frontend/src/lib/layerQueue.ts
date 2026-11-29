/**
 * File de génération des calques (un seul appel à la fois).
 * - Seuls les calques de la scène actuelle sont demandés, dans l'ordre (décor d'abord).
 * - Chaque rendu est mis en cache : un calque déjà généré n'est jamais redemandé.
 * - L'intervalle s'adapte : il double après un refus (limite de débit), puis redescend.
 */
import { loadLayer, type LoadedImage } from './pollinations';
import type { Layer } from './scene';

export type AssetStatus = 'queued' | 'loading' | 'ready' | 'error';

export interface Asset extends Partial<LoadedImage> {
  status: AssetStatus;
  attempts: number;
  error?: string;
}

const MIN_GAP = 1500;
const MAX_GAP = 20_000;
const MAX_ATTEMPTS = 6;

class LayerQueue {
  readonly assets = new Map<string, Asset>();
  private jobs = new Map<string, Layer>();
  private wanted: string[] = [];
  private busy = false;
  private gap = MIN_GAP;
  private nextAt = 0;
  private timer: number | null = null;
  private listeners = new Set<() => void>();
  private version = 0;
  model = 'flux';

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };

  getVersion = () => this.version;

  private emit() {
    this.version++;
    this.listeners.forEach((fn) => fn());
  }

  /** Déclare les calques nécessaires, par ordre de priorité. */
  want(layers: Layer[]) {
    const keys: string[] = [];
    for (const l of layers) {
      if (l.hidden || keys.includes(l.key)) continue;
      keys.push(l.key);
      if (!this.jobs.has(l.key)) this.jobs.set(l.key, l);
      if (!this.assets.has(l.key)) this.assets.set(l.key, { status: 'queued', attempts: 0 });
    }
    this.wanted = keys;
    this.emit();
    this.pump();
  }

  retry(key: string) {
    const a = this.assets.get(key);
    if (a && a.status === 'error') {
      this.assets.set(key, { status: 'queued', attempts: 0 });
      this.emit();
      this.pump();
    }
  }

  get pending() {
    return this.wanted.filter((k) => {
      const s = this.assets.get(k)?.status;
      return s === 'queued' || s === 'loading';
    }).length;
  }

  get waitMs() {
    return Math.max(0, this.nextAt - Date.now());
  }

  private pump() {
    if (this.busy || this.timer !== null) return;
    const key = this.wanted.find((k) => this.assets.get(k)?.status === 'queued');
    if (!key) return;
    const wait = this.nextAt - Date.now();
    if (wait > 0) {
      this.timer = window.setTimeout(() => {
        this.timer = null;
        this.pump();
      }, wait);
      return;
    }
    void this.run(key);
  }

  private async run(key: string) {
    const job = this.jobs.get(key);
    const asset = this.assets.get(key);
    if (!job || !asset) return;
    this.busy = true;
    this.assets.set(key, { ...asset, status: 'loading' });
    this.emit();
    try {
      const loaded = await loadLayer(job, this.model);
      this.assets.set(key, { ...loaded, status: 'ready', attempts: asset.attempts + 1 });
      this.gap = Math.max(MIN_GAP, this.gap * 0.8);
    } catch (e) {
      const attempts = asset.attempts + 1;
      this.gap = Math.min(MAX_GAP, this.gap * 2);
      this.assets.set(key, {
        status: attempts >= MAX_ATTEMPTS ? 'error' : 'queued',
        attempts,
        error: (e as Error).message,
      });
    } finally {
      this.busy = false;
      this.nextAt = Date.now() + this.gap;
      this.emit();
      this.pump();
    }
  }
}

export const layerQueue = new LayerQueue();
