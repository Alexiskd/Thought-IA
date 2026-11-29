import { useCallback, useEffect, useRef, useState } from 'react';
import { api, type ImageResult } from '../lib/api';
import { committedText } from '../lib/text';

const IDLE_MS = 700;

interface LiveState {
  image: string | null;
  prompt: string;
  pending: boolean;
  error: string | null;
  latency: number | null;
  renders: number;
}

/** Vrai quand `value` n'a pas changé depuis `ms` millisecondes. */
export function useIsIdle(value: string, ms: number) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const id = window.setTimeout(() => setSettled(value), ms);
    return () => window.clearTimeout(id);
  }, [value, ms]);
  return settled === value;
}

/**
 * Image live : un rendu à chaque mot terminé (espace / ponctuation),
 * plus un rendu quand l'utilisateur s'arrête de taper.
 * Les réponses arrivées dans le désordre sont ignorées (le dernier texte gagne),
 * et chaque texte n'est rendu qu'une fois par seed (cache).
 */
export function useLiveImage(text: string, seed: number) {
  const cache = useRef(new Map<string, ImageResult>());
  const inflight = useRef(new Map<string, Promise<ImageResult>>());
  const latest = useRef('');
  const [state, setState] = useState<LiveState>({
    image: null, prompt: '', pending: false, error: null, latency: null, renders: 0,
  });

  const idle = useIsIdle(text, IDLE_MS);
  const target = idle ? text.trim() : committedText(text);

  const ensure = useCallback(
    (prompt: string): Promise<ImageResult> => {
      const key = `${seed}::${prompt}`;
      const hit = cache.current.get(key);
      if (hit) return Promise.resolve(hit);
      const running = inflight.current.get(key);
      if (running) return running;
      const job = api
        .image(prompt, seed)
        .then((r) => {
          cache.current.set(key, r);
          return r;
        })
        .finally(() => inflight.current.delete(key));
      inflight.current.set(key, job);
      return job;
    },
    [seed],
  );

  useEffect(() => {
    latest.current = `${seed}::${target}`;
    if (!target) {
      setState((s) => ({ ...s, image: null, prompt: '', pending: false, error: null }));
      return;
    }
    const mine = latest.current;
    setState((s) => ({ ...s, pending: true, error: null }));
    ensure(target)
      .then((r) => {
        if (latest.current !== mine) return;
        setState((s) => ({
          image: r.image, prompt: target, pending: false, error: null,
          latency: r.client_ms, renders: s.renders + 1,
        }));
      })
      .catch((e: Error) => {
        if (latest.current !== mine) return;
        setState((s) => ({ ...s, pending: false, error: e.message }));
      });
  }, [target, seed, ensure]);

  return { ...state, target, ensure };
}
