/**
 * Bibliothèque de modèles low-poly construits à partir des primitives.
 * Unités ≈ mètres, origine au sol, l'objet regarde vers +Z.
 * Chaque pièce a un rôle : « main » prend la couleur demandée (« un loup blanc »).
 */
import { hexToRgb, type Vec3 } from './math';
import type { Prim } from './primitives';

export type Role = 'main' | 'accent' | 'dark' | 'skin' | 'glow' | 'detail';
export type Mat = 'matte' | 'metal' | 'glass' | 'glow';

export interface Part {
  prim: Prim;
  t: Vec3;
  r: Vec3;
  s: Vec3;
  color: Vec3;
  role: Role;
  mat: Mat;
  alpha: number;
}

interface PartOpts { r?: Vec3; role?: Role; mat?: Mat; alpha?: number }

export const p = (prim: Prim, t: Vec3, s: Vec3, color: string, o: PartOpts = {}): Part => ({
  prim, t, s, r: o.r ?? [0, 0, 0], color: hexToRgb(color), role: o.role ?? 'detail',
  mat: o.mat ?? (o.role === 'glow' ? 'glow' : 'matte'), alpha: o.alpha ?? 1,
});

const D = Math.PI / 180;

// ---------------------------------------------------------------- animaux
interface QuadOpts {
  len: number; h: number; color: string; belly?: string; neck?: number; headScale?: number;
  ears?: 'pointy' | 'round' | 'long' | 'none'; tail?: 'thin' | 'bushy' | 'long' | 'none'; snout?: number;
  horn?: boolean; trunk?: boolean; mane?: string;
}

export function quadruped(o: QuadOpts): Part[] {
  const L = o.len, H = o.h, legH = H * 0.5, bodyH = H * 0.42, bodyY = legH + bodyH / 2;
  const w = L * 0.38;
  const parts: Part[] = [];
  parts.push(p('sphere', [0, bodyY, 0], [w, bodyH, L], o.color, { role: 'main' }));
  if (o.belly) parts.push(p('sphere', [0, bodyY - bodyH * 0.12, 0], [w * 0.8, bodyH * 0.7, L * 0.8], o.belly, { role: 'accent' }));
  for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]])
    parts.push(p('cylinder', [x * w * 0.28, legH / 2, z * L * 0.32], [w * 0.22, legH, w * 0.22], o.color, { role: 'main' }));
  const neck = o.neck ?? 0.25;
  const hs = (o.headScale ?? 1) * H * 0.3;
  const headY = bodyY + bodyH * 0.3 + neck * H;
  const headZ = L * 0.5 + hs * 0.3;
  if (neck > 0.3)
    parts.push(p('cylinder', [0, bodyY + (neck * H) / 2 + bodyH * 0.2, L * 0.42], [w * 0.3, neck * H + bodyH * 0.4, w * 0.3], o.color, { role: 'main', r: [-15 * D, 0, 0] }));
  parts.push(p('sphere', [0, headY, headZ], [hs * 1.05, hs, hs * 1.2], o.color, { role: 'main' }));
  const sn = o.snout ?? 0.6;
  if (sn > 0) parts.push(p('box', [0, headY - hs * 0.15, headZ + hs * 0.55], [hs * 0.5, hs * 0.45, hs * sn], o.belly ?? o.color, { role: 'accent' }));
  parts.push(p('sphere', [0, headY - hs * 0.05, headZ + hs * (0.55 + sn / 2)], [hs * 0.16, hs * 0.14, hs * 0.12], '#111111', { role: 'dark' }));
  for (const x of [-1, 1]) parts.push(p('sphere', [x * hs * 0.28, headY + hs * 0.12, headZ + hs * 0.48], [hs * 0.12, hs * 0.12, hs * 0.08], '#111111', { role: 'dark' }));
  if (o.ears === 'pointy' || o.ears === undefined)
    for (const x of [-1, 1]) parts.push(p('cone', [x * hs * 0.3, headY + hs * 0.6, headZ - hs * 0.1], [hs * 0.3, hs * 0.5, hs * 0.2], o.color, { role: 'main' }));
  if (o.ears === 'round')
    for (const x of [-1, 1]) parts.push(p('sphere', [x * hs * 0.38, headY + hs * 0.45, headZ - hs * 0.1], [hs * 0.35, hs * 0.35, hs * 0.15], o.color, { role: 'main' }));
  if (o.ears === 'long')
    for (const x of [-1, 1]) parts.push(p('sphere', [x * hs * 0.2, headY + hs * 0.9, headZ - hs * 0.15], [hs * 0.22, hs * 1.1, hs * 0.12], o.color, { role: 'main' }));
  if (o.horn) parts.push(p('cone', [0, headY + hs * 0.75, headZ + hs * 0.3], [hs * 0.15, hs * 0.9, hs * 0.15], '#ffd700', { role: 'glow', r: [25 * D, 0, 0] }));
  if (o.trunk) parts.push(p('cylinder', [0, headY - hs * 0.7, headZ + hs * 0.55], [hs * 0.25, hs * 1.4, hs * 0.25], o.color, { role: 'main', r: [15 * D, 0, 0] }));
  if (o.mane) parts.push(p('sphere', [0, headY, headZ - hs * 0.35], [hs * 1.7, hs * 1.6, hs * 0.9], o.mane, { role: 'accent' }));
  if (o.tail === 'bushy' || o.tail === undefined)
    parts.push(p('sphere', [0, bodyY + bodyH * 0.05, -L * 0.62], [w * 0.35, w * 0.35, L * 0.45], o.color, { role: 'main', r: [-30 * D, 0, 0] }));
  if (o.tail === 'thin' || o.tail === 'long') {
    const tl = o.tail === 'long' ? L * 0.9 : L * 0.45;
    parts.push(p('cylinder', [0, bodyY, -L * 0.5 - tl * 0.35], [w * 0.08, tl, w * 0.08], o.color, { role: 'main', r: [-60 * D, 0, 0] }));
  }
  return parts;
}

function bird(color: string, span = 0.5): Part[] {
  return [
    p('sphere', [0, 0.2, 0], [span * 0.35, span * 0.3, span * 0.6], color, { role: 'main' }),
    p('sphere', [0, 0.32, span * 0.3], [span * 0.25, span * 0.25, span * 0.25], color, { role: 'main' }),
    p('cone', [0, 0.31, span * 0.47], [span * 0.08, span * 0.18, span * 0.08], '#f59e0b', { role: 'accent', r: [90 * D, 0, 0] }),
    p('box', [-span * 0.42, 0.24, 0], [span * 0.7, span * 0.03, span * 0.3], color, { role: 'main', r: [0, 0, 20 * D] }),
    p('box', [span * 0.42, 0.24, 0], [span * 0.7, span * 0.03, span * 0.3], color, { role: 'main', r: [0, 0, -20 * D] }),
  ];
}

function fish(color: string, len: number): Part[] {
  return [
    p('sphere', [0, len * 0.25, 0], [len * 0.3, len * 0.35, len], color, { role: 'main' }),
    p('cone', [0, len * 0.25, -len * 0.6], [len * 0.05, len * 0.35, len * 0.35], color, { role: 'main', r: [90 * D, 0, 0] }),
    p('cone', [0, len * 0.48, 0], [len * 0.04, len * 0.25, len * 0.2], color, { role: 'main' }),
  ];
}

// ---------------------------------------------------------------- personnages
interface HumanOpts { clothes: string; skin?: string; pants?: string; extra?: 'helmet' | 'crown' | 'hat' | 'witch' | 'visor' | 'antenna' | 'hood' | 'bandana' | 'halo'; sword?: boolean; cape?: string; metal?: boolean; h?: number }

export function humanoid(o: HumanOpts): Part[] {
  const H = o.h ?? 1.8, skin = o.skin ?? '#f1c27d', pants = o.pants ?? '#374151', mat: Mat = o.metal ? 'metal' : 'matte';
  const parts: Part[] = [
    ...[-1, 1].map((x) => p('cylinder', [x * H * 0.06, H * 0.24, 0], [H * 0.08, H * 0.48, H * 0.08], pants, { role: 'accent', mat })),
    p('box', [0, H * 0.62, 0], [H * 0.26, H * 0.32, H * 0.14], o.clothes, { role: 'main', mat }),
    ...[-1, 1].map((x) => p('cylinder', [x * H * 0.17, H * 0.6, 0], [H * 0.065, H * 0.32, H * 0.065], o.clothes, { role: 'main', mat, r: [0, 0, x * 8 * D] })),
    ...[-1, 1].map((x) => p('sphere', [x * H * 0.19, H * 0.43, 0], [H * 0.06, H * 0.06, H * 0.06], skin, { role: 'skin' })),
    p('sphere', [0, H * 0.87, 0], [H * 0.16, H * 0.18, H * 0.16], o.metal ? o.clothes : skin, { role: o.metal ? 'main' : 'skin', mat }),
  ];
  if (!o.metal) for (const x of [-1, 1]) parts.push(p('sphere', [x * H * 0.035, H * 0.885, H * 0.075], [H * 0.022, H * 0.022, H * 0.01], '#111111', { role: 'dark' }));
  const top = H * 0.96;
  if (o.extra === 'helmet') parts.push(p('sphere', [0, H * 0.9, 0], [H * 0.19, H * 0.2, H * 0.19], '#9ca3af', { mat: 'metal' }));
  if (o.extra === 'visor') {
    parts.push(p('sphere', [0, H * 0.88, 0], [H * 0.24, H * 0.24, H * 0.24], '#f8fafc', { role: 'main' }));
    parts.push(p('sphere', [0, H * 0.88, H * 0.06], [H * 0.17, H * 0.14, H * 0.14], '#1e3a8a', { mat: 'glass' }));
    parts.push(p('box', [0, H * 0.62, -H * 0.11], [H * 0.2, H * 0.24, H * 0.1], '#e5e7eb', { role: 'accent' }));
  }
  if (o.extra === 'crown') parts.push(p('torus', [0, top, 0], [H * 0.3, H * 0.25, H * 0.3], '#d4a017', { mat: 'metal' }));
  if (o.extra === 'hat') {
    parts.push(p('cylinder', [0, top - H * 0.02, 0], [H * 0.36, H * 0.02, H * 0.36], '#111827', { role: 'accent' }));
    parts.push(p('cylinder', [0, top + H * 0.05, 0], [H * 0.2, H * 0.12, H * 0.2], '#111827', { role: 'accent' }));
  }
  if (o.extra === 'witch') {
    parts.push(p('cylinder', [0, top - H * 0.02, 0], [H * 0.4, H * 0.02, H * 0.4], o.clothes, { role: 'main' }));
    parts.push(p('cone', [0, top + H * 0.15, 0], [H * 0.22, H * 0.35, H * 0.22], o.clothes, { role: 'main' }));
  }
  if (o.extra === 'antenna') {
    parts.push(p('cylinder', [0, top + H * 0.06, 0], [H * 0.015, H * 0.12, H * 0.015], '#9ca3af', { mat: 'metal' }));
    parts.push(p('sphere', [0, top + H * 0.13, 0], [H * 0.04, H * 0.04, H * 0.04], '#ef4444', { role: 'glow' }));
    for (const x of [-1, 1]) parts.push(p('sphere', [x * H * 0.05, H * 0.88, H * 0.075], [H * 0.035, H * 0.03, H * 0.01], '#22d3ee', { role: 'glow' }));
  }
  if (o.extra === 'hood') parts.push(p('sphere', [0, H * 0.89, -H * 0.02], [H * 0.2, H * 0.21, H * 0.19], o.clothes, { role: 'main' }));
  if (o.extra === 'bandana') parts.push(p('sphere', [0, H * 0.93, -H * 0.01], [H * 0.17, H * 0.1, H * 0.17], '#dc2626', { role: 'accent' }));
  if (o.extra === 'halo') parts.push(p('torus', [0, top + H * 0.06, 0], [H * 0.3, H * 0.3, H * 0.3], '#fde68a', { role: 'glow' }));
  if (o.sword) {
    parts.push(p('box', [H * 0.24, H * 0.62, H * 0.1], [H * 0.03, H * 0.5, H * 0.01], '#e5e7eb', { mat: 'metal', r: [-20 * D, 0, 0] }));
    parts.push(p('box', [H * 0.24, H * 0.42, H * 0.03], [H * 0.12, H * 0.025, H * 0.03], '#d4a017', { mat: 'metal' }));
  }
  if (o.cape) parts.push(p('box', [0, H * 0.55, -H * 0.1], [H * 0.3, H * 0.55, H * 0.02], o.cape, { role: 'accent', r: [8 * D, 0, 0] }));
  return parts;
}

function snowman(): Part[] {
  return [
    p('sphere', [0, 0.4, 0], [0.8, 0.8, 0.8], '#f8fafc', { role: 'main' }),
    p('sphere', [0, 1.0, 0], [0.55, 0.55, 0.55], '#f8fafc', { role: 'main' }),
    p('sphere', [0, 1.45, 0], [0.38, 0.38, 0.38], '#f8fafc', { role: 'main' }),
    p('cone', [0, 1.45, 0.25], [0.06, 0.25, 0.06], '#f97316', { role: 'accent', r: [90 * D, 0, 0] }),
    p('cylinder', [0, 1.68, 0], [0.32, 0.25, 0.32], '#111827', { role: 'dark' }),
  ];
}

// ---------------------------------------------------------------- bâtiments
function house(wall = '#e7d3b0', roof = '#b91c1c', w = 4, d = 3.5, h = 2.6): Part[] {
  return [
    p('box', [0, h / 2, 0], [w, h, d], wall, { role: 'main' }),
    p('box', [0, h + 0.55, -d * 0.24], [w * 1.08, 0.12, d * 0.62], roof, { role: 'accent', r: [-32 * D, 0, 0] }),
    p('box', [0, h + 0.55, d * 0.24], [w * 1.08, 0.12, d * 0.62], roof, { role: 'accent', r: [32 * D, 0, 0] }),
    p('box', [0, h + 0.5, 0], [w * 0.98, 1.0, d * 0.05], wall, { role: 'main' }),
    p('box', [0, 0.65, d / 2 + 0.02], [0.8, 1.3, 0.06], '#5b3a1e', { role: 'dark' }),
    p('box', [-w * 0.3, h * 0.6, d / 2 + 0.02], [0.7, 0.6, 0.05], '#93c5fd', { role: 'glow' }),
    p('box', [w * 0.3, h * 0.6, d / 2 + 0.02], [0.7, 0.6, 0.05], '#93c5fd', { role: 'glow' }),
    p('box', [w * 0.3, h + 1.0, -d * 0.15], [0.4, 1.0, 0.4], '#7f1d1d', { role: 'detail' }),
  ];
}

function tower(color = '#d6d3d1', roof = '#1e3a8a', h = 8, r = 1.6): Part[] {
  return [
    p('cylinder', [0, h / 2, 0], [r * 2, h, r * 2], color, { role: 'main' }),
    p('cone', [0, h + r * 0.9, 0], [r * 2.4, r * 1.8, r * 2.4], roof, { role: 'accent' }),
    p('box', [0, h * 0.6, r * 0.98], [0.5, 0.9, 0.1], '#1f2937', { role: 'dark' }),
  ];
}

function castle(): Part[] {
  const parts: Part[] = [];
  const stone = '#a8a29e';
  for (const [x, z] of [[-4, -4], [4, -4], [-4, 4], [4, 4]])
    tower(stone, '#1e3a8a', 7, 1.3).forEach((q) => parts.push({ ...q, t: [q.t[0] + x, q.t[1], q.t[2] + z] }));
  for (const [x, z, sx, sz] of [[0, -4, 8, 0.8], [0, 4, 8, 0.8], [-4, 0, 0.8, 8], [4, 0, 0.8, 8]])
    parts.push(p('box', [x, 2.5, z], [sx, 5, sz], stone, { role: 'main' }));
  for (let i = -3; i <= 3; i += 1.5) parts.push(p('box', [i, 5.3, 4], [0.6, 0.6, 0.9], stone, { role: 'main' }));
  parts.push(p('box', [0, 1.4, 4.42], [2, 2.8, 0.1], '#3f2a14', { role: 'dark' }));
  tower(stone, '#7f1d1d', 10, 1.8).forEach((q) => parts.push(q));
  return parts;
}

function lighthouse(): Part[] {
  const parts: Part[] = [];
  for (let k = 0; k < 6; k++) parts.push(p('cylinder', [0, 0.75 + k * 1.5, 0], [2 - k * 0.12, 1.5, 2 - k * 0.12], k % 2 ? '#f8fafc' : '#dc2626', { role: k % 2 ? 'accent' : 'main' }));
  parts.push(p('cylinder', [0, 9.6, 0], [1.4, 1.2, 1.4], '#fef08a', { role: 'glow', mat: 'glow' }));
  parts.push(p('cone', [0, 10.7, 0], [1.8, 1.0, 1.8], '#111827', { role: 'dark' }));
  return parts;
}

function building(color = '#64748b', h = 14): Part[] {
  const parts = [p('box', [0, h / 2, 0], [4, h, 4], color, { role: 'main' })];
  for (let y = 1.5; y < h - 1; y += 2) parts.push(p('box', [0, y, 2.02], [3.2, 0.7, 0.05], '#fde68a', { role: 'glow' }));
  return parts;
}

function windmill(): Part[] {
  return [
    p('cone', [0, 3, 0], [3, 6, 3], '#e7e5e4', { role: 'main' }),
    p('cone', [0, 6.6, 0], [1.6, 1.4, 1.6], '#7f1d1d', { role: 'accent' }),
    ...[0, 90, 180, 270].map((a) => p('box', [0, 5.6, 1.2], [0.5, 6, 0.08], '#d6d3d1', { role: 'accent', r: [0, 0, (a + 20) * D] })),
  ];
}

// ---------------------------------------------------------------- nature
function tree(leaf = '#3f8f3a'): Part[] {
  return [
    p('cylinder', [0, 1.5, 0], [0.45, 3, 0.45], '#6b4423', { role: 'detail' }),
    p('sphere', [0, 3.6, 0], [2.6, 2.4, 2.6], leaf, { role: 'main' }),
    p('sphere', [0.8, 3.1, 0.4], [1.6, 1.5, 1.6], leaf, { role: 'main' }),
    p('sphere', [-0.7, 3.2, -0.3], [1.7, 1.6, 1.7], leaf, { role: 'main' }),
  ];
}

export function pine(leaf = '#1f5f3a', h = 5): Part[] {
  return [
    p('cylinder', [0, h * 0.12, 0], [h * 0.07, h * 0.24, h * 0.07], '#5b3a1e', { role: 'detail' }),
    p('cone', [0, h * 0.42, 0], [h * 0.5, h * 0.45, h * 0.5], leaf, { role: 'main' }),
    p('cone', [0, h * 0.64, 0], [h * 0.38, h * 0.38, h * 0.38], leaf, { role: 'main' }),
    p('cone', [0, h * 0.84, 0], [h * 0.26, h * 0.32, h * 0.26], leaf, { role: 'main' }),
  ];
}

function palm(): Part[] {
  const parts: Part[] = [];
  for (let k = 0; k < 6; k++) parts.push(p('cylinder', [k * 0.12, 0.45 + k * 0.85, 0], [0.32 - k * 0.02, 0.9, 0.32 - k * 0.02], '#8b5a2b', { role: 'detail', r: [0, 0, -6 * D] }));
  for (let a = 0; a < 360; a += 60)
    parts.push(p('box', [0.7 + Math.cos(a * D) * 1.1, 5.3, Math.sin(a * D) * 1.1], [2.4, 0.06, 0.5], '#2f855a', { role: 'main', r: [0, -a * D, -18 * D] }));
  return parts;
}

function flower(color = '#ec4899'): Part[] {
  return [
    p('cylinder', [0, 0.2, 0], [0.03, 0.4, 0.03], '#15803d', { role: 'detail' }),
    ...[0, 72, 144, 216, 288].map((a) => p('sphere', [Math.cos(a * D) * 0.07, 0.42, Math.sin(a * D) * 0.07], [0.1, 0.04, 0.1], color, { role: 'main' })),
    p('sphere', [0, 0.43, 0], [0.07, 0.05, 0.07], '#facc15', { role: 'accent' }),
  ];
}

function rock(color = '#78716c', s = 1): Part[] {
  return [
    p('sphere', [0, 0.35 * s, 0], [1.4 * s, 0.8 * s, 1.1 * s], color, { role: 'main' }),
    p('sphere', [0.5 * s, 0.25 * s, 0.3 * s], [0.8 * s, 0.5 * s, 0.7 * s], color, { role: 'main' }),
  ];
}

function campfire(): Part[] {
  return [
    ...[0, 60, 120].map((a) => p('cylinder', [0, 0.12, 0], [0.14, 1.1, 0.14], '#5b3a1e', { role: 'detail', r: [90 * D, a * D, 0] })),
    p('cone', [0, 0.55, 0], [0.55, 0.9, 0.55], '#f97316', { role: 'glow' }),
    p('cone', [0, 0.5, 0], [0.32, 0.6, 0.32], '#fde047', { role: 'glow' }),
  ];
}

function mushroom(color = '#dc2626'): Part[] {
  return [
    p('cylinder', [0, 0.25, 0], [0.18, 0.5, 0.18], '#f5f5f4', { role: 'detail' }),
    p('sphere', [0, 0.5, 0], [0.7, 0.4, 0.7], color, { role: 'main' }),
    ...[[0.15, 0.1], [-0.18, 0.05], [0.02, -0.2]].map(([x, z]) => p('sphere', [x, 0.66, z], [0.1, 0.05, 0.1], '#ffffff', { role: 'accent' })),
  ];
}

function cloud(): Part[] {
  return [[0, 0, 0, 1.8], [1.2, -0.2, 0, 1.3], [-1.2, -0.25, 0.2, 1.2], [0.4, 0.4, -0.3, 1.3]].map(([x, y, z, s]) =>
    p('sphere', [x, y, z], [s, s * 0.8, s], '#f8fafc', { role: 'main' }));
}

// ---------------------------------------------------------------- véhicules
function car(color = '#2563eb', len = 4.2, low = false): Part[] {
  const h = low ? 0.55 : 0.7;
  return [
    p('box', [0, 0.35 + h / 2, 0], [1.8, h, len], color, { role: 'main', mat: 'metal' }),
    p('box', [0, 0.35 + h + (low ? 0.22 : 0.32), -len * 0.05], [1.55, low ? 0.45 : 0.62, len * (low ? 0.4 : 0.5)], '#1e293b', { mat: 'glass' }),
    ...[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, z]) => p('cylinder', [x * 0.85, 0.36, z * len * 0.32], [0.72, 0.3, 0.72], '#111111', { role: 'dark', r: [0, 0, 90 * D] })),
    ...[-1, 1].map((x) => p('sphere', [x * 0.6, 0.35 + h * 0.6, len / 2], [0.3, 0.15, 0.06], '#fef9c3', { role: 'glow' })),
  ];
}

function truck(color = '#f59e0b'): Part[] {
  return [
    p('box', [0, 1.7, -1.2], [2.3, 2.6, 5], '#e5e7eb', { role: 'accent' }),
    p('box', [0, 1.4, 2.2], [2.3, 2.1, 1.8], color, { role: 'main', mat: 'metal' }),
    p('box', [0, 1.9, 3.12], [2.0, 0.8, 0.05], '#1e293b', { mat: 'glass' }),
    ...[[-1, 2.2], [1, 2.2], [-1, -0.5], [1, -0.5], [-1, -2.6], [1, -2.6]].map(([x, z]) => p('cylinder', [x * 1.05, 0.5, z], [1, 0.4, 1], '#111111', { role: 'dark', r: [0, 0, 90 * D] })),
  ];
}

function bus(color = '#facc15'): Part[] {
  const parts = [p('box', [0, 1.7, 0], [2.5, 2.8, 10], color, { role: 'main' })];
  for (let z = -4; z <= 4; z += 1.6) for (const x of [-1, 1]) parts.push(p('box', [x * 1.26, 2.2, z], [0.05, 0.9, 1.2], '#1e293b', { mat: 'glass' }));
  for (const [x, z] of [[-1, 3.5], [1, 3.5], [-1, -3.5], [1, -3.5]]) parts.push(p('cylinder', [x * 1.15, 0.5, z], [1, 0.4, 1], '#111111', { role: 'dark', r: [0, 0, 90 * D] }));
  return parts;
}

function bike(color = '#ef4444', motor = false): Part[] {
  return [
    ...[-1, 1].map((z) => p('torus', [0, 0.35, z * 0.55], [1.1, 1.1, 1.1], '#111111', { role: 'dark', r: [0, 0, 90 * D] })),
    p('box', [0, 0.6, 0], [0.12, 0.12, 1.1], color, { role: 'main', mat: 'metal', r: [10 * D, 0, 0] }),
    motor ? p('box', [0, 0.55, -0.05], [0.4, 0.4, 0.7], color, { role: 'main', mat: 'metal' }) : p('cylinder', [0, 0.5, -0.1], [0.06, 0.5, 0.06], color, { role: 'main' }),
    p('box', [0, 0.95, 0.5], [0.6, 0.05, 0.05], '#111111', { role: 'dark' }),
  ];
}

function train(color = '#1d4ed8'): Part[] {
  const parts: Part[] = [];
  for (let k = 0; k < 3; k++) {
    parts.push(p('box', [0, 1.5, -k * 6.4], [2.6, 2.6, 6], k ? '#9ca3af' : color, { role: k ? 'accent' : 'main', mat: 'metal' }));
    for (const z of [-2, 2]) for (const x of [-1, 1]) parts.push(p('cylinder', [x * 1.1, 0.4, -k * 6.4 + z], [0.8, 0.3, 0.8], '#111111', { role: 'dark', r: [0, 0, 90 * D] }));
  }
  parts.push(p('cylinder', [0, 3.2, 1.5], [0.5, 1.2, 0.5], '#111111', { role: 'dark' }));
  return parts;
}

function boat(color = '#7c2d12', len = 5): Part[] {
  return [
    p('box', [0, 0.45, 0], [len * 0.36, 0.9, len * 0.8], color, { role: 'main' }),
    p('pyramid', [0, 0.45, len * 0.5], [len * 0.36, 0.9, len * 0.36], color, { role: 'main', r: [90 * D, 0, 0] }),
    p('box', [0, 0.92, 0], [len * 0.32, 0.06, len * 0.76], '#d6b48a', { role: 'detail' }),
  ];
}

function sailboat(color = '#f8fafc'): Part[] {
  return [
    ...boat('#1e3a8a', 5),
    p('cylinder', [0, 4, 0.2], [0.12, 6.2, 0.12], '#78350f', { role: 'detail' }),
    p('cone', [0, 3.7, -0.7], [0.05, 5, 2.2], color, { role: 'main' }),
    p('cone', [0, 3.2, 1.3], [0.05, 4, 1.6], color, { role: 'main' }),
  ];
}

function ship(): Part[] {
  return [
    ...boat('#111827', 14),
    p('box', [0, 2, -1.5], [4, 2.2, 5], '#f8fafc', { role: 'main' }),
    p('cylinder', [0, 4, -2.5], [1.1, 2.5, 1.1], '#dc2626', { role: 'accent' }),
  ];
}

function airplane(color = '#f8fafc'): Part[] {
  return [
    p('cylinder', [0, 0, 0], [1.2, 9, 1.2], color, { role: 'main', mat: 'metal', r: [90 * D, 0, 0] }),
    p('cone', [0, 0, 5.1], [1.2, 1.2, 1.2], color, { role: 'main', mat: 'metal', r: [90 * D, 0, 0] }),
    p('box', [0, -0.1, 0.5], [10, 0.12, 1.8], color, { role: 'main', mat: 'metal' }),
    p('box', [0, 0.9, -4.1], [0.12, 1.8, 1.2], '#dc2626', { role: 'accent' }),
    p('box', [0, 0.1, -4.1], [3.4, 0.1, 0.9], color, { role: 'main', mat: 'metal' }),
    ...[-1, 1].map((x) => p('cylinder', [x * 2.4, -0.6, 0.8], [0.55, 1.4, 0.55], '#9ca3af', { mat: 'metal', r: [90 * D, 0, 0] })),
  ];
}

function helicopter(color = '#dc2626'): Part[] {
  return [
    p('sphere', [0, 0, 0], [2.2, 2, 3.2], color, { role: 'main', mat: 'metal' }),
    p('sphere', [0, 0.25, 0.9], [1.6, 1.2, 1.4], '#1e293b', { mat: 'glass' }),
    p('cylinder', [0, 0.3, -3], [0.35, 4, 0.35], color, { role: 'main', mat: 'metal', r: [90 * D, 0, 0] }),
    p('box', [0, 1.25, 0], [8, 0.06, 0.35], '#111111', { role: 'dark' }),
    p('box', [0, 1.25, 0], [0.35, 0.06, 8], '#111111', { role: 'dark' }),
    ...[-1, 1].map((x) => p('box', [x * 0.9, -1.2, 0], [0.12, 0.12, 3], '#374151', { role: 'dark' })),
  ];
}

function rocket(color = '#f8fafc'): Part[] {
  return [
    p('cylinder', [0, 3, 0], [1.4, 6, 1.4], color, { role: 'main', mat: 'metal' }),
    p('cone', [0, 7, 0], [1.4, 2, 1.4], '#dc2626', { role: 'accent' }),
    p('sphere', [0, 4.6, 0.62], [0.55, 0.55, 0.2], '#60a5fa', { mat: 'glass' }),
    ...[0, 120, 240].map((a) => p('box', [Math.sin(a * D) * 0.8, 0.8, Math.cos(a * D) * 0.8], [0.08, 1.6, 0.9], '#dc2626', { role: 'accent', r: [0, a * D, 0] })),
    p('cone', [0, -0.5, 0], [0.9, 1.2, 0.9], '#f97316', { role: 'glow', r: [180 * D, 0, 0] }),
  ];
}

function saucer(): Part[] {
  return [
    p('sphere', [0, 0, 0], [5, 0.9, 5], '#9ca3af', { role: 'main', mat: 'metal' }),
    p('sphere', [0, 0.45, 0], [2, 1.4, 2], '#67e8f9', { mat: 'glass', alpha: 0.8 }),
    ...[0, 60, 120, 180, 240, 300].map((a) => p('sphere', [Math.cos(a * D) * 2.1, -0.15, Math.sin(a * D) * 2.1], [0.3, 0.2, 0.3], '#a3e635', { role: 'glow' })),
  ];
}

function hotAirBalloon(color = '#ef4444'): Part[] {
  return [
    p('sphere', [0, 6, 0], [5, 5.6, 5], color, { role: 'main' }),
    p('cylinder', [0, 6, 0], [5.05, 1, 5.05], '#facc15', { role: 'accent' }),
    p('box', [0, 1.3, 0], [1.3, 1, 1.3], '#92400e', { role: 'detail' }),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => p('cylinder', [x * 0.9, 2.6, z * 0.9], [0.04, 2.6, 0.04], '#57534e', { role: 'dark' })),
  ];
}

// ---------------------------------------------------------------- objets
function table(color = '#92400e'): Part[] {
  return [
    p('box', [0, 0.75, 0], [1.6, 0.08, 0.9], color, { role: 'main' }),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => p('box', [x * 0.72, 0.37, z * 0.38], [0.07, 0.74, 0.07], color, { role: 'main' })),
  ];
}

function chair(color = '#92400e'): Part[] {
  return [
    p('box', [0, 0.45, 0], [0.5, 0.06, 0.5], color, { role: 'main' }),
    p('box', [0, 0.75, -0.22], [0.5, 0.6, 0.05], color, { role: 'main' }),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => p('box', [x * 0.22, 0.22, z * 0.22], [0.05, 0.45, 0.05], color, { role: 'main' })),
  ];
}

function bench(color = '#92400e'): Part[] {
  return [
    p('box', [0, 0.45, 0], [2, 0.08, 0.5], color, { role: 'main' }),
    p('box', [0, 0.8, -0.22], [2, 0.4, 0.06], color, { role: 'main' }),
    ...[-1, 1].map((x) => p('box', [x * 0.85, 0.22, 0], [0.08, 0.45, 0.45], '#1f2937', { role: 'dark', mat: 'metal' })),
  ];
}

function lamp(): Part[] {
  return [
    p('cylinder', [0, 0.03, 0], [0.4, 0.06, 0.4], '#1f2937', { role: 'dark', mat: 'metal' }),
    p('cylinder', [0, 0.6, 0], [0.04, 1.2, 0.04], '#1f2937', { role: 'dark', mat: 'metal' }),
    p('cone', [0, 1.3, 0], [0.55, 0.35, 0.55], '#fef3c7', { role: 'main' }),
    p('sphere', [0, 1.2, 0], [0.18, 0.18, 0.18], '#fde68a', { role: 'glow' }),
  ];
}

function chest(): Part[] {
  return [
    p('box', [0, 0.35, 0], [1.2, 0.7, 0.8], '#92400e', { role: 'main' }),
    p('cylinder', [0, 0.72, 0], [0.8, 1.2, 0.8], '#92400e', { role: 'main', r: [0, 0, 90 * D] }),
    p('box', [0, 0.5, 0.41], [0.2, 0.25, 0.04], '#d4a017', { role: 'accent', mat: 'metal' }),
    p('sphere', [0, 0.9, 0], [0.9, 0.4, 0.6], '#facc15', { role: 'glow' }),
  ];
}

function swordObj(): Part[] {
  return [
    p('box', [0, 1.1, 0], [0.12, 1.6, 0.03], '#e5e7eb', { role: 'main', mat: 'metal' }),
    p('box', [0, 0.3, 0], [0.5, 0.06, 0.08], '#d4a017', { role: 'accent', mat: 'metal' }),
    p('cylinder', [0, 0.12, 0], [0.06, 0.3, 0.06], '#3f2a14', { role: 'dark' }),
  ];
}

function guitar(color = '#b45309'): Part[] {
  return [
    p('sphere', [0, 0.35, 0], [0.5, 0.55, 0.12], color, { role: 'main' }),
    p('sphere', [0, 0.72, 0], [0.38, 0.4, 0.12], color, { role: 'main' }),
    p('box', [0, 1.2, 0], [0.07, 0.8, 0.05], '#3f2a14', { role: 'dark' }),
    p('cylinder', [0, 0.5, 0.06], [0.14, 0.02, 0.14], '#111111', { role: 'dark', r: [90 * D, 0, 0] }),
  ];
}

function piano(): Part[] {
  return [
    p('box', [0, 0.75, 0], [1.6, 1.3, 0.6], '#111111', { role: 'main', mat: 'metal' }),
    p('box', [0, 0.75, 0.42], [1.5, 0.06, 0.3], '#f8fafc', { role: 'accent' }),
    ...[-1, 1].map((x) => p('box', [x * 0.7, 0.35, 0.5], [0.08, 0.7, 0.08], '#111111', { role: 'dark' })),
  ];
}

function fountain(): Part[] {
  return [
    p('cylinder', [0, 0.3, 0], [4, 0.6, 4], '#d6d3d1', { role: 'main' }),
    p('cylinder', [0, 0.56, 0], [3.6, 0.1, 3.6], '#38bdf8', { mat: 'glass', alpha: 0.85 }),
    p('cylinder', [0, 1.2, 0], [0.5, 1.4, 0.5], '#d6d3d1', { role: 'main' }),
    p('cylinder', [0, 1.9, 0], [1.6, 0.25, 1.6], '#d6d3d1', { role: 'main' }),
    p('sphere', [0, 2.3, 0], [0.5, 0.9, 0.5], '#7dd3fc', { mat: 'glass', alpha: 0.7 }),
  ];
}

function planet(color = '#f59e0b'): Part[] {
  return [
    p('sphere', [0, 0, 0], [4, 4, 4], color, { role: 'main' }),
    p('torus', [0, 0, 0], [12, 1, 12], '#fde68a', { role: 'accent', r: [20 * D, 0, 10 * D], alpha: 0.85 }),
  ];
}

function mystery(): Part[] {
  return [
    p('cylinder', [0, 0.9, 0], [0.8, 1.0, 0.8], '#8b5cf6', { role: 'main' }),
    p('sphere', [0, 1.4, 0], [0.8, 0.8, 0.8], '#8b5cf6', { role: 'main' }),
    p('sphere', [0, 0.4, 0], [0.8, 0.8, 0.8], '#8b5cf6', { role: 'main' }),
    p('torus', [0, 0.9, 0], [2.4, 2.4, 2.4], '#22d3ee', { role: 'glow', r: [70 * D, 0, 0] }),
  ];
}

const prim = (pr: Prim, s: Vec3 = [1, 1, 1], y = 0.5): Part[] => [p(pr, [0, y * s[1], 0], s, '#cccccc', { role: 'main' })];

/** Associe le nom anglais (issu du lexique) à un modèle. Les mots inconnus reçoivent un modèle « mystère ». */
export function modelFor(en: string): { parts: Part[]; known: boolean; flying?: boolean } {
  const e = en.toLowerCase();
  const has = (...ws: string[]) => ws.some((w) => e.includes(w));
  const M = (parts: Part[], flying = false) => ({ parts, known: true, flying });
  if (has('pine')) return M(pine());
  if (has('palm')) return M(palm());
  if (has('tree')) return M(tree());
  if (has('ferrari', 'sports car')) return M(car('#dc2626', 4.5, true));
  if (has('truck', 'tractor')) return M(truck());
  if (has('bus')) return M(bus());
  if (has('train')) return M(train());
  if (has('motorcycle')) return M(bike('#111827', true));
  if (has('bicycle')) return M(bike());
  if (has('car')) return M(car());
  if (has('sailboat')) return M(sailboat());
  if (has('ship')) return M(ship());
  if (has('rowboat')) return M(boat('#92400e', 3));
  if (has('boat')) return M(boat());
  if (has('helicopter')) return M(helicopter(), true);
  if (has('airplane', 'plane')) return M(airplane(), true);
  if (has('rocket')) return M(rocket());
  if (has('saucer')) return M(saucer(), true);
  if (has('hot air')) return M(hotAirBalloon(), true);
  if (has('balloon')) return M([p('sphere', [0, 1.6, 0], [0.7, 0.85, 0.7], '#ef4444', { role: 'main' }), p('cylinder', [0, 0.6, 0], [0.02, 1.2, 0.02], '#e5e7eb')], true);
  if (has('castle')) return M(castle());
  if (has('lighthouse')) return M(lighthouse());
  if (has('tower')) return M(tower());
  if (has('church')) return M([...house('#e7e5e4', '#57534e', 5, 7, 4), ...tower('#e7e5e4', '#57534e', 8, 1.2).map((q) => ({ ...q, t: [q.t[0], q.t[1], q.t[2] - 4] as Vec3 }))]);
  if (has('building')) return M(building());
  if (has('windmill')) return M(windmill());
  if (has('cabin')) return M(house('#92400e', '#3f2a14', 3.2, 3, 2.2));
  if (has('house')) return M(house());
  if (has('tent')) return M([p('pyramid', [0, 1, 0], [2.6, 2, 2.6], '#16a34a', { role: 'main' })]);
  if (has('pyramid')) return M([p('pyramid', [0, 4, 0], [9, 8, 9], '#e2c27a', { role: 'main' })]);
  if (has('statue')) return M(humanoid({ clothes: '#a8a29e', skin: '#a8a29e', pants: '#a8a29e', h: 2.6 }).concat(p('box', [0, -0.3, 0], [1.2, 0.6, 1.2], '#78716c')).map((q) => ({ ...q, t: [q.t[0], q.t[1] + 0.6, q.t[2]] as Vec3 })));
  if (has('fountain')) return M(fountain());
  if (has('flower')) return M(flower());
  if (has('mushroom')) return M(mushroom());
  if (has('rock')) return M(rock());
  if (has('stone')) return M(rock('#a8a29e', 0.4));
  if (has('campfire')) return M(campfire());
  if (has('cloud')) return M(cloud(), true);
  if (has('planet')) return M(planet(), true);
  if (has('table')) return M(table());
  if (has('chair')) return M(chair());
  if (has('bench')) return M(bench());
  if (has('lantern', 'lamp')) return M(lamp());
  if (has('treasure', 'chest')) return M(chest());
  if (has('sword')) return M(swordObj());
  if (has('guitar')) return M(guitar());
  if (has('piano')) return M(piano());
  if (has('book')) return M([p('box', [0, 0.04, 0], [0.4, 0.08, 0.55], '#7c2d12', { role: 'main' }), p('box', [0.01, 0.04, 0], [0.38, 0.06, 0.52], '#f5f5f4')]);
  if (has('pumpkin')) return M([p('sphere', [0, 0.35, 0], [0.9, 0.65, 0.9], '#f97316', { role: 'main' }), p('cylinder', [0, 0.72, 0], [0.08, 0.2, 0.08], '#15803d')]);
  if (has('cake')) return M([p('cylinder', [0, 0.2, 0], [0.8, 0.4, 0.8], '#f9a8d4', { role: 'main' }), p('cylinder', [0, 0.45, 0], [0.04, 0.15, 0.04], '#fde68a', { role: 'glow' })]);
  if (has('pizza')) return M([p('cylinder', [0, 0.02, 0], [0.9, 0.04, 0.9], '#f59e0b', { role: 'main' })]);
  if (has('snowman')) return M(snowman());
  // primitives (comme dans Blender)
  if (has('cube')) return M(prim('box'));
  if (has('sphere')) return M(prim('sphere'));
  if (has('cylinder')) return M(prim('cylinder'));
  if (has('cone')) return M(prim('cone'));
  if (has('torus', 'ring', 'donut')) return M([p('torus', [0, 0.5, 0], [1, 1, 1], '#cccccc', { role: 'main', r: [90 * D, 0, 0] })]);
  // personnages
  if (has('knight')) return M(humanoid({ clothes: '#9ca3af', metal: true, extra: 'helmet', sword: true, cape: '#991b1b' }));
  if (has('astronaut')) return M(humanoid({ clothes: '#f8fafc', pants: '#e5e7eb', extra: 'visor' }));
  if (has('robot')) return M(humanoid({ clothes: '#94a3b8', pants: '#64748b', metal: true, extra: 'antenna' }));
  if (has('wizard')) return M(humanoid({ clothes: '#4338ca', pants: '#312e81', extra: 'witch', cape: '#312e81' }));
  if (has('witch')) return M(humanoid({ clothes: '#111827', pants: '#111827', extra: 'witch' }));
  if (has('king', 'queen', 'prince', 'princess')) return M(humanoid({ clothes: has('princess', 'queen') ? '#db2777' : '#7c3aed', extra: 'crown', cape: '#991b1b' }));
  if (has('pirate')) return M(humanoid({ clothes: '#7f1d1d', extra: 'hat', sword: true }));
  if (has('soldier', 'samurai', 'viking')) return M(humanoid({ clothes: '#3f6212', extra: 'helmet', sword: true }));
  if (has('ninja')) return M(humanoid({ clothes: '#111827', pants: '#111827', extra: 'hood', sword: true }));
  if (has('ghost')) return M([p('sphere', [0, 1.3, 0], [1, 1.2, 1], '#f8fafc', { role: 'main', alpha: 0.75 }), p('cone', [0, 0.6, 0], [1, 1.2, 1], '#f8fafc', { role: 'main', alpha: 0.75, r: [180 * D, 0, 0] })], true);
  if (has('zombie', 'vampire')) return M(humanoid({ clothes: has('vampire') ? '#111827' : '#4d7c0f', skin: has('vampire') ? '#e5e7eb' : '#84cc16', cape: has('vampire') ? '#7f1d1d' : undefined }));
  if (has('angel')) return M(humanoid({ clothes: '#f8fafc', pants: '#f8fafc', extra: 'halo' }), true);
  if (has('fairy')) return M(humanoid({ clothes: '#a7f3d0', pants: '#a7f3d0', h: 0.5, extra: 'halo' }), true);
  if (has('baby')) return M(humanoid({ clothes: '#bfdbfe', h: 0.7 }));
  if (has('child', 'girl', 'boy')) return M(humanoid({ clothes: has('girl') ? '#ec4899' : '#3b82f6', h: 1.2 }));
  if (has('woman')) return M(humanoid({ clothes: '#db2777' }));
  if (has('man', 'person')) return M(humanoid({ clothes: '#2563eb' }));
  // animaux
  if (has('wolf')) return M(quadruped({ len: 1.3, h: 0.9, color: '#6b7280', belly: '#d1d5db', ears: 'pointy', tail: 'bushy' }));
  if (has('fox')) return M(quadruped({ len: 0.9, h: 0.55, color: '#ea580c', belly: '#fff7ed', ears: 'pointy', tail: 'bushy' }));
  if (has('dog')) return M(quadruped({ len: 0.9, h: 0.65, color: '#a16207', ears: 'round', tail: 'thin' }));
  if (has('cat')) return M(quadruped({ len: 0.6, h: 0.4, color: '#f97316', ears: 'pointy', tail: 'long', snout: 0.25 }));
  if (has('rabbit')) return M(quadruped({ len: 0.45, h: 0.35, color: '#e7e5e4', ears: 'long', tail: 'bushy', snout: 0.2 }));
  if (has('squirrel')) return M(quadruped({ len: 0.35, h: 0.25, color: '#b45309', ears: 'pointy', tail: 'bushy', snout: 0.3 }));
  if (has('bear', 'panda')) return M(quadruped({ len: 2, h: 1.3, color: has('panda') ? '#f5f5f4' : '#5b3a1e', ears: 'round', tail: 'none', snout: 0.4 }));
  if (has('lion')) return M(quadruped({ len: 1.9, h: 1.1, color: '#d97706', ears: 'round', tail: 'thin', mane: '#92400e', snout: 0.4 }));
  if (has('tiger')) return M(quadruped({ len: 2, h: 1, color: '#ea580c', belly: '#fff7ed', ears: 'round', tail: 'long', snout: 0.35 }));
  if (has('unicorn')) return M(quadruped({ len: 2.2, h: 1.8, color: '#f5f5f4', ears: 'pointy', tail: 'thin', neck: 0.45, horn: true, mane: '#f9a8d4' }));
  if (has('horse')) return M(quadruped({ len: 2.2, h: 1.8, color: '#7c2d12', ears: 'pointy', tail: 'thin', neck: 0.45, snout: 0.9 }));
  if (has('deer', 'doe')) return M(quadruped({ len: 1.6, h: 1.4, color: '#a16207', belly: '#fef3c7', ears: 'long', tail: 'none', neck: 0.4 }));
  if (has('cow')) return M(quadruped({ len: 2.2, h: 1.5, color: '#f5f5f4', belly: '#111111', ears: 'round', tail: 'thin', snout: 0.5 }));
  if (has('sheep')) return M(quadruped({ len: 1.2, h: 0.9, color: '#f5f5f4', ears: 'round', tail: 'none', snout: 0.3 }));
  if (has('pig')) return M(quadruped({ len: 1.2, h: 0.7, color: '#f9a8d4', ears: 'pointy', tail: 'thin', snout: 0.3 }));
  if (has('elephant')) return M(quadruped({ len: 3.5, h: 3, color: '#9ca3af', ears: 'round', tail: 'thin', trunk: true, snout: 0, headScale: 1.3 }));
  if (has('giraffe')) return M(quadruped({ len: 2.2, h: 2.4, color: '#facc15', ears: 'pointy', tail: 'thin', neck: 0.9, snout: 0.5 }));
  if (has('monkey')) return M(quadruped({ len: 0.7, h: 0.6, color: '#78350f', ears: 'round', tail: 'long', snout: 0.2 }));
  if (has('dinosaur')) return M(quadruped({ len: 6, h: 4, color: '#15803d', belly: '#a3e635', ears: 'none', tail: 'long', neck: 0.4, snout: 0.8 }));
  if (has('dragon')) {
    const parts = quadruped({ len: 5, h: 3, color: '#b91c1c', belly: '#fbbf24', ears: 'pointy', tail: 'long', neck: 0.5, snout: 0.8 });
    for (const x of [-1, 1]) parts.push(p('pyramid', [x * 2.6, 3.4, -0.3], [4.5, 0.08, 3], '#7f1d1d', { role: 'main', r: [0, 0, x * -25 * D] }));
    return M(parts, true);
  }
  if (has('penguin')) return M([p('sphere', [0, 0.45, 0], [0.5, 0.9, 0.45], '#111827', { role: 'main' }), p('sphere', [0, 0.42, 0.08], [0.38, 0.7, 0.35], '#f8fafc', { role: 'accent' }), p('cone', [0, 0.78, 0.25], [0.06, 0.15, 0.06], '#f59e0b', { r: [90 * D, 0, 0] })]);
  if (has('owl')) return M([p('sphere', [0, 0.35, 0], [0.45, 0.6, 0.4], '#78350f', { role: 'main' }), ...[-1, 1].map((x) => p('sphere', [x * 0.1, 0.5, 0.17], [0.14, 0.14, 0.05], '#fde68a', { role: 'glow' }))]);
  if (has('eagle')) return M(bird('#78350f', 1.8), true);
  if (has('seagull')) return M(bird('#f8fafc', 1), true);
  if (has('raven', 'bat')) return M(bird('#111827', 0.9), true);
  if (has('butterfly')) return M([p('box', [-0.12, 0, 0], [0.22, 0.01, 0.3], '#a855f7', { role: 'main', r: [0, 0, 25 * D] }), p('box', [0.12, 0, 0], [0.22, 0.01, 0.3], '#a855f7', { role: 'main', r: [0, 0, -25 * D] }), p('cylinder', [0, 0, 0], [0.03, 0.25, 0.03], '#111111', { r: [90 * D, 0, 0] })], true);
  if (has('bird', 'chicken', 'duck')) return M(bird(has('duck') ? '#facc15' : has('chicken') ? '#f8fafc' : '#3b82f6', 0.5), !has('chicken', 'duck'));
  if (has('whale')) return M(fish('#1e3a8a', 10));
  if (has('shark')) return M(fish('#64748b', 4));
  if (has('dolphin')) return M(fish('#60a5fa', 2.2));
  if (has('fish')) return M(fish('#f97316', 0.6));
  if (has('snake')) return M([0, 1, 2, 3].map((k) => p('sphere', [Math.sin(k) * 0.3, 0.1, k * 0.35 - 0.5], [0.25, 0.2, 0.45], '#65a30d', { role: 'main' })));
  if (has('animals')) return M(quadruped({ len: 1, h: 0.8, color: '#a16207' }));
  return { parts: mystery(), known: false };
}

export const COLOR_HEX: Record<string, string> = {
  red: '#dc2626', blue: '#2563eb', green: '#16a34a', yellow: '#facc15', black: '#1f1f1f', white: '#f5f5f5',
  pink: '#f472b6', purple: '#8b5cf6', orange: '#f97316', grey: '#9ca3af', golden: '#d4a017', gold: '#d4a017',
  silver: '#cbd5e1', brown: '#7c4a21',
};

export const SIZE_MUL: Record<string, number> = { small: 0.6, tiny: 0.35, large: 1.6, huge: 2.2, giant: 2.8 };

export { tree, building, rock, flower, cloud };
