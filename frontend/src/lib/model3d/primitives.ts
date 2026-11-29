/**
 * Primitives unitaires (mêmes conventions que Blender, axe vertical = Y ici) :
 * cube 1x1x1 centré, sphère rayon 0,5, cylindre et cône rayon 0,5 hauteur 1 centrés,
 * tore (rayon 0,35 / section 0,15), plan 1x1 horizontal.
 */
export type Prim = 'box' | 'sphere' | 'cylinder' | 'cone' | 'pyramid' | 'torus' | 'plane';

export interface Geometry {
  pos: Float32Array;
  nor: Float32Array;
  idx: Uint16Array;
  edges: Uint16Array;
}

class Builder {
  p: number[] = [];
  n: number[] = [];
  i: number[] = [];
  e: number[] = [];

  vert(p: number[], n: number[]) {
    this.p.push(p[0], p[1], p[2]);
    this.n.push(n[0], n[1], n[2]);
    return this.p.length / 3 - 1;
  }

  /** Grille paramétrique (u, v dans [0,1]) : triangles + arêtes des quads. */
  grid(nu: number, nv: number, f: (u: number, v: number) => { p: number[]; n: number[] }, edges = true) {
    const base = this.p.length / 3;
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const r = f(i / nu, j / nv);
        this.vert(r.p, r.n);
      }
    const id = (i: number, j: number) => base + j * (nu + 1) + i;
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const a = id(i, j), b = id(i + 1, j), c = id(i + 1, j + 1), d = id(i, j + 1);
        this.i.push(a, b, c, a, c, d);
        if (edges) this.e.push(a, b, a, d);
      }
    if (edges) {
      for (let i = 0; i < nu; i++) this.e.push(id(i, nv), id(i + 1, nv));
      for (let j = 0; j < nv; j++) this.e.push(id(nu, j), id(nu, j + 1));
    }
  }

  fan(center: number[], ring: number[][], n: number[], flip = false) {
    const c = this.vert(center, n);
    const ids = ring.map((p) => this.vert(p, n));
    for (let k = 0; k < ids.length; k++) {
      const a = ids[k], b = ids[(k + 1) % ids.length];
      if (flip) this.i.push(c, b, a);
      else this.i.push(c, a, b);
      this.e.push(a, b);
    }
  }

  build(): Geometry {
    return {
      pos: new Float32Array(this.p),
      nor: new Float32Array(this.n),
      idx: new Uint16Array(this.i),
      edges: new Uint16Array(this.e),
    };
  }
}

const TAU = Math.PI * 2;

function box(): Geometry {
  const b = new Builder();
  const faces: [number[], number[], number[]][] = [
    [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
    [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
    [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
  ];
  for (const [n, u, v] of faces)
    b.grid(1, 1, (s, t) => ({
      p: [n[0] * 0.5 + u[0] * (s - 0.5) + v[0] * (t - 0.5), n[1] * 0.5 + u[1] * (s - 0.5) + v[1] * (t - 0.5), n[2] * 0.5 + u[2] * (s - 0.5) + v[2] * (t - 0.5)],
      n,
    }));
  return b.build();
}

function sphere(): Geometry {
  const b = new Builder();
  b.grid(24, 14, (u, v) => {
    const th = u * TAU, ph = v * Math.PI;
    const n = [Math.sin(ph) * Math.cos(th), Math.cos(ph), -Math.sin(ph) * Math.sin(th)];
    return { p: [n[0] * 0.5, n[1] * 0.5, n[2] * 0.5], n };
  });
  return b.build();
}

function ring(r: number, y: number, seg: number, offset = 0) {
  const out: number[][] = [];
  for (let k = 0; k < seg; k++) {
    const a = (k / seg) * TAU + offset;
    out.push([Math.cos(a) * r, y, -Math.sin(a) * r]);
  }
  return out;
}

function cylinder(): Geometry {
  const b = new Builder();
  const seg = 24;
  b.grid(seg, 1, (u, v) => {
    const a = u * TAU;
    const n = [Math.cos(a), 0, -Math.sin(a)];
    return { p: [n[0] * 0.5, v - 0.5, n[2] * 0.5], n };
  });
  b.fan([0, 0.5, 0], ring(0.5, 0.5, seg), [0, 1, 0]);
  b.fan([0, -0.5, 0], ring(0.5, -0.5, seg), [0, -1, 0], true);
  return b.build();
}

/** Cône (24 côtés) ou pyramide à base carrée 1x1 (4 côtés, tournée de 45°). */
function cone(seg = 24): Geometry {
  const b = new Builder();
  const R = seg === 4 ? Math.SQRT1_2 : 0.5;
  const off = seg === 4 ? Math.PI / 4 : 0;
  const k = R; // pente : la normale latérale vaut (cos a, R, -sin a) normalisée
  if (seg === 4) {
    // faces planes : normales constantes par face
    for (let f = 0; f < 4; f++) {
      const a0 = off + (f / 4) * TAU, a1 = off + ((f + 1) / 4) * TAU, am = (a0 + a1) / 2;
      const l = Math.hypot(1, k);
      const n = [Math.cos(am) / l, k / l, -Math.sin(am) / l];
      const p0 = [Math.cos(a0) * R, -0.5, -Math.sin(a0) * R], p1 = [Math.cos(a1) * R, -0.5, -Math.sin(a1) * R];
      const i0 = b.vert(p0, n), i1 = b.vert(p1, n), i2 = b.vert([0, 0.5, 0], n);
      b.i.push(i0, i1, i2);
      b.e.push(i0, i1, i1, i2);
    }
  } else {
    b.grid(seg, 1, (u, v) => {
      const a = u * TAU;
      const r = R * (1 - v);
      const l = Math.hypot(1, k);
      return { p: [Math.cos(a) * r, v - 0.5, -Math.sin(a) * r], n: [Math.cos(a) / l, k / l, -Math.sin(a) / l] };
    });
  }
  b.fan([0, -0.5, 0], ring(R, -0.5, seg, off), [0, -1, 0], true);
  return b.build();
}

function torus(): Geometry {
  const b = new Builder();
  const R = 0.35, r = 0.15;
  b.grid(32, 12, (u, v) => {
    const a = u * TAU, c = v * TAU;
    const n = [Math.cos(c) * Math.cos(a), Math.sin(c), -Math.cos(c) * Math.sin(a)];
    return { p: [(R + r * Math.cos(c)) * Math.cos(a), r * Math.sin(c), -(R + r * Math.cos(c)) * Math.sin(a)], n };
  });
  return b.build();
}

function plane(): Geometry {
  const b = new Builder();
  b.grid(1, 1, (u, v) => ({ p: [u - 0.5, 0, 0.5 - v], n: [0, 1, 0] }));
  return b.build();
}

let cache: Record<Prim, Geometry> | null = null;

export function geometries(): Record<Prim, Geometry> {
  if (!cache) cache = { box: box(), sphere: sphere(), cylinder: cylinder(), cone: cone(), pyramid: cone(4), torus: torus(), plane: plane() };
  return cache;
}
