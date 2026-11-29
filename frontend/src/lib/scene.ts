/**
 * Analyse locale (gratuite, instantanée) d'un texte en scène à calques :
 * un fond (décor + ambiance) et un calque par objet nommé.
 * « Une forêt au coucher du soleil, près d'un lac, avec un loup qui hurle »
 *   -> fond « dense forest, calm lake » + ambiance « sunset »
 *   -> calque « loup qui hurle » (wolf, howling)
 */
import {
  BACKGROUNDS, BREAKERS, COUNTS, DETERMINERS, IGNORED, MODIFIERS, MOOD_LIGHT, MOOD_PROMPTS, MOODS,
  OBJECTS, SIZE_SCALE, fold, type Size,
} from './lexicon';

export type StyleId = 'photo' | 'cinema' | 'anime' | 'aquarelle' | '3d' | 'pixel';

export const STYLES: Record<StyleId, { label: string; prompt: string }> = {
  photo: { label: 'Photo', prompt: 'photorealistic, highly detailed, natural colors' },
  cinema: { label: 'Cinéma', prompt: 'cinematic film still, dramatic lighting, highly detailed' },
  anime: { label: 'Anime', prompt: 'anime illustration, vibrant colors, clean lines' },
  aquarelle: { label: 'Aquarelle', prompt: 'watercolor painting, soft textured paper' },
  '3d': { label: '3D', prompt: '3D animated film render, soft global illumination' },
  pixel: { label: 'Pixel art', prompt: 'detailed pixel art' },
};

interface Tok { raw: string; f: string; punct: boolean }

export interface ObjectSpec {
  id: string;
  label: string;
  en: string;
  mods: string[];
  size: Size;
  sky: boolean;
  count: number;
  place: { x?: number; depth?: 'far' | 'near' };
}

export interface SceneParts { bg: string[]; moods: string[]; objects: ObjectSpec[] }

export interface Layer {
  id: string;
  kind: 'background' | 'object';
  label: string;
  prompt: string;
  seed: number;
  /** Clé du rendu en cache : change si le prompt ou la seed changent. */
  key: string;
  width: number;
  height: number;
  cutout: boolean;
  /** Ancre bas-centre, en fraction du cadre. */
  x: number;
  y: number;
  /** Hauteur en fraction du cadre. */
  scale: number;
  depth: number;
  count: number;
  hidden: boolean;
}

export interface Override { dx?: number; dy?: number; scale?: number; hidden?: boolean; reseed?: number }

export interface Scene { layers: Layer[]; moods: string[] }

function tokenize(text: string): Tok[] {
  const out: Tok[] = [];
  const re = /[A-Za-zÀ-ÖØ-öø-ÿœŒæÆ0-9-]+|[.,;:!?]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const raw = m[0];
    out.push({ raw, f: fold(raw), punct: /^[.,;:!?]$/.test(raw) });
  }
  return out;
}

function lookupObject(f: string) {
  return (
    OBJECTS[f] ||
    OBJECTS[f.replace(/x$/, '')] ||
    OBJECTS[f.replace(/s$/, '')] ||
    (f.endsWith('aux') ? OBJECTS[f.slice(0, -3) + 'al'] : undefined)
  );
}

function bgLookup(f: string): string | undefined {
  if (f in BACKGROUNDS) return BACKGROUNDS[f];
  const sg = f.replace(/[sx]$/, '');
  return sg !== f && sg in BACKGROUNDS ? BACKGROUNDS[sg] : undefined;
}

const POSITION_WORDS = new Set(['gauche', 'droite', 'centre', 'milieu', 'loin', 'fond', 'horizon', 'devant', 'premier', 'plan', 'ciel']);

const singular = (f: string) => (lookupObject(f) && !OBJECTS[f] ? f.replace(/[sx]$/, '') : f);

const isModifierWord = (f: string) => !!MODIFIERS[f] && !lookupObject(f);

export function parseParts(text: string): SceneParts {
  const toks = tokenize(text);
  const bg: string[] = [];
  const moods: string[] = [];
  const objects: ObjectSpec[] = [];
  const seen: Record<string, number> = {};

  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (t.punct) continue;
    if (MOODS[t.f]) {
      if (!moods.includes(MOODS[t.f])) moods.push(MOODS[t.f]);
      continue;
    }
    const b = bgLookup(t.f);
    if (b !== undefined) {
      if (b && !bg.includes(b)) bg.push(b);
      continue;
    }
    const prev = i > 0 ? toks[i - 1] : null;
    if (!prev || prev.punct || !DETERMINERS.has(prev.f)) continue;

    // adjectifs placés avant le nom : « un petit chat »
    const pre: Tok[] = [];
    let j = i;
    while (j + 1 < toks.length && isModifierWord(toks[j].f) && !toks[j + 1].punct) {
      pre.push(toks[j]);
      j++;
    }
    const noun = toks[j];
    if (noun.punct || IGNORED.has(noun.f) || BREAKERS.has(noun.f) || DETERMINERS.has(noun.f)) continue;
    if (MOODS[noun.f] || bgLookup(noun.f) !== undefined || isModifierWord(noun.f) || noun.f.length < 2) continue;

    const mods: Tok[] = [...pre];
    let k = j + 1;
    while (k < toks.length && mods.length < 4) {
      const tk = toks[k];
      if (tk.punct) break;
      if (tk.f === 'qui' || (tk.f === 'en' && k + 1 < toks.length && !DETERMINERS.has(toks[k + 1].f))) { k++; continue; }
      if (BREAKERS.has(tk.f) || DETERMINERS.has(tk.f) || MOODS[tk.f] || bgLookup(tk.f) !== undefined || lookupObject(tk.f)) break;
      if (IGNORED.has(tk.f)) { k++; continue; }
      mods.push(tk);
      k++;
    }

    // placement : quelques mots après le nom (« à gauche », « au loin », « dans le ciel »)
    const place: ObjectSpec['place'] = {};
    let sky = false;
    for (let p = j + 1; p < Math.min(toks.length, j + 9); p++) {
      const f = toks[p].f;
      if (toks[p].punct || f === 'et' || f === 'avec') break;
      // un nouveau groupe nominal commence : ses indications de place ne nous concernent pas
      const nx = toks[p + 1];
      if (DETERMINERS.has(f) && nx && !nx.punct && !POSITION_WORDS.has(nx.f)) break;
      if (f === 'gauche') place.x = 0.22;
      else if (f === 'droite') place.x = 0.78;
      else if (f === 'centre' || f === 'milieu') place.x = 0.5;
      else if (f === 'loin' || f === 'fond' || f === 'horizon') place.depth = 'far';
      else if (f === 'devant' || f === 'premier') place.depth = 'near';
      else if (f === 'ciel' || f === 'vole' || f === 'volant' || f === 'survole') sky = true;
    }

    const entry = lookupObject(noun.f);
    const base = singular(noun.f);
    seen[base] = (seen[base] ?? 0) + 1;
    objects.push({
      id: `${base}#${seen[base]}`,
      label: [...pre, noun, ...mods.slice(pre.length)].map((x) => x.raw).join(' '),
      en: entry ? entry.en : noun.raw,
      mods: mods.map((m) => MODIFIERS[m.f] ?? m.raw),
      size: entry ? entry.size : 'M',
      sky: sky || !!entry?.sky,
      count: Math.min(5, COUNTS[prev.f] ?? 1),
      place,
    });
    i = j;
  }
  // « soleil » seul = journée ensoleillée ; avec un moment précis, il n'ajoute rien.
  const timed = moods.some((m) => m === 'sunset' || m === 'dawn' || m === 'night');
  return { bg, moods: timed ? moods.filter((m) => m !== 'sunny') : moods, objects };
}

/** Une histoire : chaque phrase hérite du décor, de l'ambiance et des sujets précédents si elle n'en donne pas. */
export function parseStory(sentences: string[]): SceneParts[] {
  const out: SceneParts[] = [];
  let last: SceneParts = { bg: [], moods: [], objects: [] };
  for (const s of sentences) {
    const p = parseParts(s);
    const merged: SceneParts = {
      bg: p.bg.length ? p.bg : last.bg,
      moods: p.moods.length ? p.moods : last.moods,
      objects: p.objects.length ? p.objects : last.objects,
    };
    out.push(merged);
    last = merged;
  }
  return out;
}

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

const GROUND_X = [0.68, 0.3, 0.5, 0.86, 0.14, 0.4, 0.6];
const SKY_X = [0.26, 0.74, 0.5, 0.12, 0.88];

export function buildScene(
  parts: SceneParts,
  baseSeed: number,
  style: StyleId,
  overrides: Record<string, Override> = {},
): Scene {
  const layers: Layer[] = [];
  const { bg, moods, objects } = parts;
  if (!bg.length && !moods.length && !objects.length) return { layers, moods };

  const styleP = STYLES[style].prompt;
  const moodP = moods.map((m) => MOOD_PROMPTS[m]).filter(Boolean).join(', ');
  const light = moods.map((m) => MOOD_LIGHT[m]).filter(Boolean)[0] ?? 'soft studio light';
  const seedOf = (id: string) => ((baseSeed + hash(id) + (overrides[id]?.reseed ?? 0) * 7919) % 999_983);

  const bgPrompt = [
    bg.length ? bg.join(', ') : 'scenic landscape',
    moodP,
    'wide establishing shot, empty scenery, no people, no animals',
    styleP,
  ].filter(Boolean).join(', ');
  const bgSeed = seedOf('background');
  const bgO = overrides.background ?? {};
  layers.push({
    id: 'background', kind: 'background', label: 'Décor', prompt: bgPrompt, seed: bgSeed,
    key: `bg|${bgPrompt}|${bgSeed}`, width: 960, height: 640, cutout: false,
    x: 0.5, y: 1, scale: 1, depth: -10, count: 1, hidden: !!bgO.hidden,
  });

  let ground = 0;
  let skyI = 0;
  objects.forEach((ob) => {
    const prompt = [
      ob.en, ...ob.mods,
      'single subject, full body, centered, isolated on a plain pure white background, no ground, no shadow',
      light, styleP,
    ].join(', ');
    const seed = seedOf(ob.id);
    const ov = overrides[ob.id] ?? {};
    let x: number;
    let y: number;
    let scale = SIZE_SCALE[ob.size];
    let depth = 1;
    if (ob.sky) {
      x = ob.place.x ?? SKY_X[skyI++ % SKY_X.length];
      y = 0.42;
      scale *= 0.8;
      depth = 0;
    } else {
      x = ob.place.x ?? GROUND_X[ground++ % GROUND_X.length];
      y = 0.9;
      if (ob.place.depth === 'far') { y = 0.7; scale *= 0.55; depth = 0.5; }
      if (ob.place.depth === 'near') { y = 0.98; scale *= 1.3; depth = 2; }
    }
    layers.push({
      id: ob.id, kind: 'object', label: ob.label, prompt, seed,
      key: `obj|${prompt}|${seed}`, width: 512, height: 512, cutout: true,
      x: x + (ov.dx ?? 0), y: y + (ov.dy ?? 0), scale: scale * (ov.scale ?? 1), depth,
      count: ob.count, hidden: !!ov.hidden,
    });
  });
  layers.sort((a, b) => a.depth - b.depth);
  return { layers, moods };
}
