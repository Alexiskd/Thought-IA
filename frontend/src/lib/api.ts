const BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

export type Provider = 'fal' | 'demo';

export interface AppConfig {
  provider: Provider;
  image_model: string;
  video_model: string;
}

export interface ImageResult {
  image: string;
  seed: number;
  provider: Provider;
  latency_ms: number;
  /** Aller-retour mesuré côté navigateur. */
  client_ms: number;
}

export type ShotStatus = 'IN_QUEUE' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';

export interface Shot {
  id: string;
  story_id: string;
  index: number;
  text: string;
  kind: 'video' | 'still';
  status: ShotStatus;
  video_url: string | null;
  still_url: string | null;
  error: string | null;
}

export interface CreateShotBody {
  story_id: string;
  index: number;
  text: string;
  context: string;
  keyframe: string | null;
  seed: number;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string; detail?: string };
  if (!res.ok) throw new Error(data.error || data.detail || `Erreur HTTP ${res.status}`);
  return data as T;
}

export const api = {
  config: () => request<AppConfig>('/api/config/'),

  async image(text: string, seed: number): Promise<ImageResult> {
    const started = performance.now();
    const data = await request<Omit<ImageResult, 'client_ms'>>('/api/live/image/', {
      method: 'POST',
      body: JSON.stringify({ text, seed }),
    });
    return { ...data, client_ms: Math.round(performance.now() - started) };
  },

  createShot: (body: CreateShotBody) =>
    request<Shot>('/api/shots/', { method: 'POST', body: JSON.stringify(body) }),

  getShot: (id: string) => request<Shot>(`/api/shots/${id}/`),
};

export const isFinal = (s: Shot | null) => !!s && (s.status === 'COMPLETED' || s.status === 'FAILED');
