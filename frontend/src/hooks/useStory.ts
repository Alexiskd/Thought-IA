import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, isFinal, type ImageResult, type Shot } from '../lib/api';
import { newId, splitSentences } from '../lib/text';

export interface StoryShot {
  index: number;
  text: string;
  keyframe: string | null;
  shot: Shot | null;
  error: string | null;
}

const POLL_MS = 2000;
const KEYFRAME_WAIT_MS = 6000;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, reject) => window.setTimeout(() => reject(new Error('timeout')), ms)),
  ]);
}

/**
 * Mode vidéo : chaque phrase terminée devient un plan.
 * L'image live de la phrase sert d'image de départ du plan (continuité visuelle),
 * puis le plan est suivi jusqu'à ce que la vidéo soit prête.
 */
export function useStory(
  text: string,
  enabled: boolean,
  seed: number,
  ensure: (prompt: string) => Promise<ImageResult>,
) {
  const storyId = useRef(newId());
  const submitted = useRef(new Set<string>());
  const polling = useRef(new Set<string>());
  const [shots, setShots] = useState<StoryShot[]>([]);
  const shotsRef = useRef(shots);
  shotsRef.current = shots;

  const done = useMemo(() => splitSentences(text).done, [text]);
  const doneKey = done.join('\u0000');

  const patch = useCallback((index: number, sentence: string, change: Partial<StoryShot>) => {
    setShots((prev) => prev.map((s) => (s.index === index && s.text === sentence ? { ...s, ...change } : s)));
  }, []);

  // Une phrase modifiée invalide son plan et tous les suivants.
  useEffect(() => {
    if (!enabled) return;
    setShots((prev) => {
      let k = 0;
      while (k < prev.length && k < done.length && prev[k].text === done[k]) k++;
      return k === prev.length ? prev : prev.slice(0, k);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doneKey, enabled]);

  // Lance un plan pour chaque nouvelle phrase terminée.
  useEffect(() => {
    if (!enabled) return;
    done.forEach((sentence, index) => {
      const key = `${storyId.current}|${seed}|${index}|${sentence}`;
      if (submitted.current.has(key)) return;
      submitted.current.add(key);
      const story = storyId.current;
      setShots((prev) => [...prev.slice(0, index), { index, text: sentence, keyframe: null, shot: null, error: null }]);
      const context = done.slice(0, index).join(' ');
      void (async () => {
        let keyframe: string | null = null;
        try {
          keyframe = (await withTimeout(ensure(sentence), KEYFRAME_WAIT_MS)).image;
          patch(index, sentence, { keyframe });
        } catch {
          /* le serveur générera l'image de départ lui-même */
        }
        if (story !== storyId.current) return;
        try {
          const shot = await api.createShot({ story_id: story, index, text: sentence, context, keyframe, seed });
          patch(index, sentence, { shot });
        } catch (e) {
          patch(index, sentence, { error: (e as Error).message });
        }
      })();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doneKey, enabled, seed]);

  // Suivi des plans en cours.
  useEffect(() => {
    const id = window.setInterval(() => {
      for (const s of shotsRef.current) {
        const shot = s.shot;
        if (!shot || isFinal(shot) || polling.current.has(shot.id)) continue;
        polling.current.add(shot.id);
        api
          .getShot(shot.id)
          .then((fresh) => setShots((prev) => prev.map((p) => (p.shot?.id === fresh.id ? { ...p, shot: fresh } : p))))
          .catch(() => undefined)
          .finally(() => polling.current.delete(shot.id));
      }
    }, POLL_MS);
    return () => window.clearInterval(id);
  }, []);

  const reset = useCallback(() => {
    storyId.current = newId();
    submitted.current.clear();
    setShots([]);
  }, []);

  const ready = shots.filter((s) => s.shot?.status === 'COMPLETED').length;
  return { shots, reset, ready };
}
