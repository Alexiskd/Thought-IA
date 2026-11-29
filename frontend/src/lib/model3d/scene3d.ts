/**
 * Texte -> scène 3D : réutilise l'analyse du texte (décor, ambiance, objets)
 * et place des modèles low-poly dans un monde Y-haut, origine au sol.
 */
import type { SceneParts } from '../scene';
import { hexToRgb, rng, type Vec3 } from './math';
import { COLOR_HEX, SIZE_MUL, cloud, flower, modelFor, p, pine, rock, tree, building, type Part } from './models';

export interface Obj3D {
  id: string;
  label: string;
  kind: 'object' | 'environment';
  parts: Part[];
  pos: Vec3;
  yaw: number;
  scale: number;
  hidden: boolean;
  known: boolean;
  /** Rayon et hauteur approximatifs (sélection, cadrage, étiquettes). */
  radius: number;
  height: number;
}

export interface Env3D {
  skyTop: Vec3;
  skyBottom: Vec3;
  lightDir: Vec3;
  lightColor: Vec3;
  ambSky: Vec3;
  ambGround: Vec3;
  fog: number;
  fogColor: Vec3;
  grid: boolean;
  particles: 'rain' | 'snow' | 'stars' | null;
  night: boolean;
}

export interface Scene3D { objects: Obj3D[]; env: Env3D }

export interface Override3D { dx?: number; dz?: number; dy?: number; yaw?: number; scale?: number; hidden?: boolean }

function bounds(parts: Part[]) {
  let r = 0.5, h = 0.5;
  for (const q of parts) {
    const ext = Math.max(q.s[0], q.s[1], q.s[2]) / 2;
    r = Math.max(r, Math.hypot(q.t[0], q.t[2]) + ext);
    h = Math.max(h, q.t[1] + q.s[1] / 2);
  }
  return { radius: r, height: h };
}

const has = (list: string[], ...ws: string[]) => list.some((b) => ws.some((w) => b.toLowerCase().includes(w)));

function environment(bg: string[], moods: string[], seed: number): { env: Env3D; parts: Part[] } {
  const R = rng(seed + 17);
  const parts: Part[] = [];
  const m = (k: string) => moods.includes(k);
  const night = m('night');
  const space = has(bg, 'space', 'cosmos');
  const snow = m('snow');
  const any = bg.length > 0 || moods.length > 0;

  let skyTop: Vec3 = hexToRgb('#3a3a3a'), skyBottom: Vec3 = hexToRgb('#4d4d4d');
  let lightColor: Vec3 = [1, 0.98, 0.94], lightDir: Vec3 = [0.5, 0.8, 0.35];
  let ambSky: Vec3 = [0.55, 0.58, 0.62], ambGround: Vec3 = [0.3, 0.3, 0.3];
  let fog = 0, fogColor: Vec3 = skyBottom;
  if (any) {
    skyTop = hexToRgb('#3b82f6'); skyBottom = hexToRgb('#bfe3ff'); ambSky = [0.6, 0.7, 0.85]; ambGround = [0.35, 0.32, 0.28];
    fog = 0.00012; fogColor = skyBottom;
  }
  if (m('sunset')) { skyTop = hexToRgb('#2e1a5c'); skyBottom = hexToRgb('#ff8c4a'); lightColor = [1, 0.62, 0.35]; lightDir = [0, 0.25, -1]; ambSky = [0.55, 0.42, 0.55]; fogColor = hexToRgb('#e7795a'); }
  if (m('dawn')) { skyTop = hexToRgb('#3b2f7a'); skyBottom = hexToRgb('#f9a8d4'); lightColor = [1, 0.8, 0.8]; lightDir = [0.8, 0.3, -0.5]; fogColor = hexToRgb('#f0b5cf'); }
  if (night) { skyTop = hexToRgb('#030614'); skyBottom = hexToRgb('#18214d'); lightColor = [0.45, 0.55, 0.9]; ambSky = [0.18, 0.22, 0.4]; ambGround = [0.06, 0.06, 0.1]; fogColor = hexToRgb('#101633'); }
  if (m('storm') || m('rain')) { skyTop = hexToRgb('#1f2937'); skyBottom = hexToRgb('#6b7280'); lightColor = [0.7, 0.72, 0.78]; ambSky = [0.45, 0.48, 0.55]; fog = 0.0006; fogColor = skyBottom; }
  if (m('fog')) { skyTop = hexToRgb('#9ca3af'); skyBottom = hexToRgb('#e5e7eb'); fog = 0.003; fogColor = skyBottom; }
  if (snow && !night) { skyTop = hexToRgb('#94a3b8'); skyBottom = hexToRgb('#e2e8f0'); fog = Math.max(fog, 0.0004); fogColor = skyBottom; lightColor = [0.95, 0.97, 1]; }
  if (space) { skyTop = hexToRgb('#000000'); skyBottom = hexToRgb('#0b1026'); fog = 0; ambSky = [0.25, 0.25, 0.35]; }

  // sol
  let ground: string | null = any ? '#4d7c3a' : null;
  if (has(bg, 'desert', 'dune', 'beach', 'island')) ground = '#e2c27a';
  if (has(bg, 'city', 'street', 'paris', 'tokyo', 'london', 'highway', 'road', 'station', 'airport', 'stadium')) ground = '#4b5563';
  if (has(bg, 'interior', 'kitchen', 'bedroom', 'living', 'office', 'library', 'restaurant')) ground = '#a16207';
  if (snow || has(bg, 'ice', 'glacier')) ground = '#f1f5f9';
  if (m('autumn')) ground = '#a16207';
  if (space) ground = null;
  if (night && ground) ground = '#1f2d24';
  if (ground) parts.push(p('cylinder', [0, -0.05, 0], [160, 0.1, 160], ground, { role: 'detail' }));

  // eau
  if (has(bg, 'sea', 'ocean', 'beach', 'island', 'lagoon', 'harbor', 'reef'))
    parts.push(p('box', [0, 0.02, -48], [200, 0.04, 80], night ? '#0b2447' : '#1d6fa5', { mat: 'glass', alpha: 0.92 }));
  else if (has(bg, 'lake', 'river', 'swamp', 'waterfall'))
    parts.push(p('cylinder', [0, 0.03, -16], [30, 0.04, 16], night ? '#0b2447' : '#2b7bb9', { mat: 'glass', alpha: 0.9 }));

  // relief
  if (has(bg, 'mountain', 'hill', 'volcano', 'cliff', 'valley', 'canyon', 'glacier')) {
    for (let k = 0; k < 7; k++) {
      const x = -60 + k * 20 + R() * 8, h = has(bg, 'hill') ? 8 + R() * 6 : 20 + R() * 18, w = h * 1.4;
      parts.push(p('cone', [x, h / 2, -70 - R() * 20], [w, h, w], night ? '#1e2235' : '#6b7280', { role: 'main' }));
      if (!has(bg, 'hill')) parts.push(p('cone', [x, h * 0.86, -70.2], [w * 0.3, h * 0.28, w * 0.3], '#f8fafc', { role: 'accent' }));
    }
    if (has(bg, 'volcano')) parts.push(p('sphere', [0, 34, -80], [8, 6, 8], '#f97316', { role: 'glow' }));
  }
  if (has(bg, 'desert', 'dune'))
    for (let k = 0; k < 9; k++) parts.push(p('sphere', [-50 + k * 12 + R() * 6, 0, -30 - R() * 30], [18, 5 + R() * 4, 12], '#d4a75a', { role: 'main' }));

  // végétation
  const forest = has(bg, 'forest', 'woods', 'jungle');
  if (forest || has(bg, 'park', 'garden', 'countryside', 'island', 'valley')) {
    const n = forest ? 46 : 14;
    for (let k = 0; k < n; k++) {
      const a = R() * Math.PI * 2, d = 14 + R() * 26;
      const x = Math.cos(a) * d, z = Math.sin(a) * d - 6;
      if (z > 4 && Math.abs(x) < 14) continue; // garder la vue dégagée devant la caméra
      const s = 0.7 + R() * 0.8;
      const model = has(bg, 'jungle', 'island') ? 'palm' : forest && R() < 0.7 ? 'pine' : 'tree';
      const src = model === 'pine' ? pine(night ? '#0f2a1d' : snow ? '#2f4f3f' : '#1f5f3a', 6) : model === 'tree' ? tree(m('autumn') ? '#c2410c' : '#3f8f3a') : modelFor('palm tree').parts;
      for (const q of src) parts.push({ ...q, t: [x + q.t[0] * s, q.t[1] * s, z + q.t[2] * s], s: [q.s[0] * s, q.s[1] * s, q.s[2] * s] });
    }
  }
  if (has(bg, 'meadow', 'field', 'garden', 'park') || m('spring'))
    for (let k = 0; k < 60; k++) {
      const x = (R() - 0.5) * 40, z = (R() - 0.5) * 30 - 4;
      const col = ['#ec4899', '#facc15', '#f8fafc', '#a855f7'][k % 4];
      for (const q of flower(col)) parts.push({ ...q, t: [x + q.t[0], q.t[1], z + q.t[2]] });
    }
  if (has(bg, 'city', 'street', 'paris', 'tokyo', 'london', 'village'))
    for (let k = 0; k < 16; k++) {
      const x = -48 + k * 6.4 + R() * 2, z = -26 - R() * 14, h = has(bg, 'village') ? 5 + R() * 3 : 10 + R() * 26;
      const col = ['#64748b', '#94a3b8', '#475569', '#78716c'][k % 4];
      for (const q of building(col, h)) parts.push({ ...q, t: [x + q.t[0], q.t[1], z + q.t[2]], r: q.r, mat: q.role === 'glow' && !night ? 'matte' : q.mat, color: q.role === 'glow' && !night ? hexToRgb('#cbd5e1') : q.color });
    }
  if (has(bg, 'paris')) {
    // silhouette de tour en treillis (pyramides empilées)
    for (const [y, w, h] of [[8, 14, 16], [22, 7, 14], [34, 3.4, 12]] as const)
      parts.push(p('pyramid', [0, y, -40], [w, h, w], '#6b4f3a', { role: 'main' }));
  }
  if (has(bg, 'cave')) parts.push(p('sphere', [0, 0, -4], [60, 30, 60], '#3f3f46', { role: 'main' }));
  if (!night && !space && (m('day') || m('sunny') || m('summer') || has(bg, 'sky')))
    for (let k = 0; k < 6; k++) {
      const x = -40 + k * 16 + R() * 6, y = 18 + R() * 8, z = -40 - R() * 20, s = 1.5 + R();
      for (const q of cloud()) parts.push({ ...q, t: [x + q.t[0] * s, y + q.t[1] * s, z + q.t[2] * s], s: [q.s[0] * s, q.s[1] * s, q.s[2] * s] });
    }
  for (let k = 0; k < (any && !space && ground ? 6 : 0); k++) {
    const a = R() * Math.PI * 2, d = 9 + R() * 10;
    for (const q of rock(night ? '#3f3f46' : '#78716c', 0.4 + R() * 0.6)) parts.push({ ...q, t: [Math.cos(a) * d + q.t[0], q.t[1], Math.sin(a) * d - 4 + q.t[2]] });
  }

  // astres
  if (m('sunset') || m('dawn')) parts.push(p('sphere', [0, 6, -110], [16, 16, 16], '#ffd27a', { role: 'glow' }));
  else if (!night && !space && any && !m('rain') && !m('storm') && !m('fog')) parts.push(p('sphere', [40, 60, -100], [10, 10, 10], '#fff7d6', { role: 'glow' }));
  if (night) parts.push(p('sphere', [-35, 40, -90], [8, 8, 8], '#e0e7ff', { role: 'glow' }));
  if (space) parts.push(p('sphere', [30, 12, -60], [20, 20, 20], '#3b82f6', { role: 'main' }), p('sphere', [-40, 25, -90], [10, 10, 10], '#f59e0b', { role: 'glow' }));

  const particles = m('rain') || m('storm') ? 'rain' : snow ? 'snow' : night || space ? 'stars' : null;
  return {
    env: { skyTop, skyBottom, lightDir, lightColor, ambSky, ambGround, fog, fogColor, grid: !ground, particles, night },
    parts,
  };
}

const GROUND_SLOTS: [number, number][] = [[0, 0], [-3.4, -0.8], [3.4, -0.8], [-6.5, -2.2], [6.5, -2.2], [-1.8, 2], [1.8, 2], [0, -4]];

export function buildScene3D(parts: SceneParts, seed: number, overrides: Record<string, Override3D> = {}): Scene3D {
  const { env, parts: envParts } = environment(parts.bg, parts.moods, seed);
  const objects: Obj3D[] = [];
  if (envParts.length)
    objects.push({
      id: 'environment', label: 'Décor', kind: 'environment', parts: envParts, pos: [0, 0, 0], yaw: 0, scale: 1,
      hidden: !!overrides.environment?.hidden, known: true, radius: 40, height: 10,
    });

  let slot = 0;
  let skySlot = 0;
  parts.objects.forEach((ob, i) => {
    const R = rng(seed + i * 977 + ob.id.length * 31);
    const model = modelFor(ob.en);
    let mul = 1;
    let colorHex: string | null = null;
    let metal = false, glass = false, glow = false, lift = 0;
    for (const mod of ob.mods) {
      const k = mod.toLowerCase();
      if (COLOR_HEX[k]) colorHex = COLOR_HEX[k];
      if (SIZE_MUL[k]) mul *= SIZE_MUL[k];
      if (k === 'metal' || k === 'mechanical' || k === 'silver' || k === 'golden' || k === 'gold') metal = true;
      if (k === 'crystal') glass = true;
      if (k === 'glowing' || k === 'shining' || k === 'magical') glow = true;
      if (k === 'flying') lift = 3;
      if (k === 'jumping') lift = 0.8;
    }
    const tinted = model.parts.map((q) => {
      if (q.role !== 'main') return q;
      return {
        ...q,
        color: colorHex ? hexToRgb(colorHex) : q.color,
        mat: glass ? 'glass' as const : metal ? 'metal' as const : glow ? 'glow' as const : q.mat,
        alpha: glass ? 0.6 : q.alpha,
      };
    });
    const flying = ob.sky || model.flying;
    const ov = overrides[ob.id] ?? {};
    const n = Math.max(1, ob.count);
    const b = bounds(tinted);
    const scale = mul * (ov.scale ?? 1);
    let x: number, z: number, y = lift;
    if (ob.place.x !== undefined) {
      x = (ob.place.x - 0.5) * 16;
      z = 0;
    } else if (flying) {
      x = [-4, 4, 0, -8, 8][skySlot % 5];
      z = -2;
    } else {
      [x, z] = GROUND_SLOTS[slot % GROUND_SLOTS.length];
      slot++;
    }
    if (flying) { y = Math.max(y, 7 + (skySlot % 3) * 2); skySlot++; }
    if (ob.place.depth === 'far') z -= 12;
    if (ob.place.depth === 'near') z += 3;
    // les gros modèles reculent pour ne pas écraser les autres
    if (b.radius * scale > 3 && !flying && ob.place.depth === undefined) z -= b.radius * scale * 0.8;
    const yaw = (R() - 0.5) * 0.9 + (ov.yaw ?? 0);
    const spacing = b.radius * scale * 2.1 + 0.4;
    for (let k = 0; k < n; k++) {
      const off = k - (n - 1) / 2;
      objects.push({
        id: n > 1 ? `${ob.id}~${k}` : ob.id,
        label: n > 1 ? `${ob.label} ${k + 1}` : ob.label,
        kind: 'object',
        parts: tinted,
        pos: [x + off * spacing + (ov.dx ?? 0), y + (ov.dy ?? 0), z + Math.abs(off) * 0.6 * spacing + (ov.dz ?? 0)],
        yaw: yaw + off * 0.25,
        scale,
        hidden: !!ov.hidden,
        known: model.known,
        radius: b.radius * scale,
        height: b.height * scale,
      });
    }
  });
  return { objects, env };
}
