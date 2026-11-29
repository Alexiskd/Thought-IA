/**
 * Moteur de rendu WebGL minimal, sans dépendance, façon viewport Blender :
 * dégradé de ciel, grille + axes (X rouge, Y vert), ombrage Solide / Matériau / Filaire,
 * contour orange de la sélection, brouillard, particules (pluie, neige, étoiles).
 */
import { compose, lookAt, mul, normalMatrix, perspective, type Mat4, type Vec3 } from './math';
import { geometries, type Prim } from './primitives';
import type { Env3D, Scene3D } from './scene3d';

export type Shading = 'solid' | 'material' | 'wire';

export interface Camera { target: Vec3; yaw: number; pitch: number; dist: number; fov: number }

export interface DrawState {
  scene: Scene3D;
  camera: Camera;
  shading: Shading;
  selected: string | null;
  time: number;
  /** Facteur d'apparition par objet (0 -> 1) pour l'animation « pop ». */
  appear: (id: string) => number;
  showGrid: boolean;
}

const MESH_VS = `
attribute vec3 aPos; attribute vec3 aNor;
uniform mat4 uVP; uniform mat4 uM; uniform mat3 uN;
varying vec3 vN; varying vec3 vW;
void main(){ vec4 w = uM * vec4(aPos,1.0); vW = w.xyz; vN = normalize(uN * aNor); gl_Position = uVP * w; }`;

const MESH_FS = `
precision mediump float;
varying vec3 vN; varying vec3 vW;
uniform vec3 uColor; uniform float uAlpha; uniform float uGlow; uniform float uMetal;
uniform vec3 uLightDir; uniform vec3 uLightCol; uniform vec3 uAmbSky; uniform vec3 uAmbGround;
uniform vec3 uCam; uniform float uFog; uniform vec3 uFogCol;
void main(){
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  vec3 L = normalize(uLightDir);
  float dif = max(dot(n, L), 0.0);
  vec3 amb = mix(uAmbGround, uAmbSky, n.y * 0.5 + 0.5);
  vec3 V = normalize(uCam - vW);
  float spec = pow(max(dot(reflect(-L, n), V), 0.0), mix(16.0, 64.0, uMetal)) * mix(0.15, 0.9, uMetal);
  vec3 c = uColor * (amb * 0.75 + uLightCol * dif * 0.85) + uLightCol * spec;
  c = mix(c, uColor * 1.15, uGlow);
  float d = length(uCam - vW);
  c = mix(c, uFogCol, (1.0 - exp(-uFog * d * d)) * (1.0 - uGlow * 0.85));
  gl_FragColor = vec4(c, uAlpha);
}`;

const LINE_VS = `
attribute vec3 aPos; uniform mat4 uVP; uniform mat4 uM;
void main(){ gl_Position = uVP * uM * vec4(aPos,1.0); }`;
const LINE_FS = `precision mediump float; uniform vec4 uColor; void main(){ gl_FragColor = uColor; }`;

const SKY_VS = `attribute vec2 aPos; varying float vY; void main(){ vY = aPos.y*0.5+0.5; gl_Position = vec4(aPos,0.999,1.0); }`;
const SKY_FS = `precision mediump float; varying float vY; uniform vec3 uTop; uniform vec3 uBottom;
void main(){ gl_FragColor = vec4(mix(uBottom, uTop, smoothstep(0.0, 1.0, vY)), 1.0); }`;

const PTS_VS = `
attribute vec3 aPos; uniform mat4 uVP; uniform float uTime; uniform float uSpeed; uniform float uSize; uniform vec3 uCam;
void main(){
  vec3 p = aPos; p.y = mod(p.y - uTime * uSpeed, 40.0) - 2.0;
  if (uSpeed > 0.0) { p.x += sin(uTime + aPos.z) * 0.3 * (uSpeed < 5.0 ? 1.0 : 0.0); }
  vec4 c = uVP * vec4(p + vec3(uCam.x, 0.0, uCam.z), 1.0);
  gl_Position = c; gl_PointSize = uSize * (uSpeed > 0.0 ? 60.0 / max(c.w, 1.0) : 1.0);
}`;
const PTS_FS = `precision mediump float; uniform vec4 uColor; void main(){ gl_FragColor = uColor; }`;

interface GpuGeom { pos: WebGLBuffer; nor: WebGLBuffer; idx: WebGLBuffer; edges: WebGLBuffer; count: number; edgeCount: number }

function compile(gl: WebGLRenderingContext, vs: string, fs: string) {
  const mk = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, mk(gl.VERTEX_SHADER, vs));
  gl.attachShader(prog, mk(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? 'link');
  const u: Record<string, WebGLUniformLocation | null> = {};
  const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS) as number;
  for (let i = 0; i < n; i++) {
    const info = gl.getActiveUniform(prog, i)!;
    u[info.name] = gl.getUniformLocation(prog, info.name);
  }
  return { prog, u, a: (name: string) => gl.getAttribLocation(prog, name) };
}

export function cameraEye(c: Camera): Vec3 {
  const cp = Math.cos(c.pitch);
  return [c.target[0] + Math.sin(c.yaw) * cp * c.dist, c.target[1] + Math.sin(c.pitch) * c.dist, c.target[2] + Math.cos(c.yaw) * cp * c.dist];
}

export function viewProj(c: Camera, aspect: number): Mat4 {
  return mul(perspective(c.fov, aspect, 0.1, 600), lookAt(cameraEye(c), c.target));
}

/** Matrice monde d'une pièce : racine de l'objet (position, lacet, échelle animée) puis la pièce. */
export function partMatrix(pos: Vec3, yaw: number, scale: number, t: Vec3, r: Vec3, s: Vec3): Mat4 {
  return mul(compose(pos, [0, yaw, 0], [scale, scale, scale]), compose(t, r, s));
}

export class Viewport {
  private gl: WebGLRenderingContext;
  private mesh;
  private line;
  private sky;
  private pts;
  private geo: Record<Prim, GpuGeom>;
  private gridBuf: WebGLBuffer;
  private gridCount: number;
  private axisBuf: WebGLBuffer;
  private skyBuf: WebGLBuffer;
  private ptsBuf: WebGLBuffer;
  private ptsCount = 1500;

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl', { antialias: true, preserveDrawingBuffer: true });
    if (!gl) throw new Error('WebGL indisponible');
    this.gl = gl;
    this.mesh = compile(gl, MESH_VS, MESH_FS);
    this.line = compile(gl, LINE_VS, LINE_FS);
    this.sky = compile(gl, SKY_VS, SKY_FS);
    this.pts = compile(gl, PTS_VS, PTS_FS);
    // (cast : les typages DOM récents distinguent ArrayBuffer / SharedArrayBuffer)
    const buf = (data: ArrayBufferView, target: number = gl.ARRAY_BUFFER) => {
      const b = gl.createBuffer()!;
      gl.bindBuffer(target, b);
      gl.bufferData(target, data as unknown as BufferSource, gl.STATIC_DRAW);
      return b;
    };
    const g = geometries();
    this.geo = {} as Record<Prim, GpuGeom>;
    (Object.keys(g) as Prim[]).forEach((k) => {
      this.geo[k] = {
        pos: buf(g[k].pos), nor: buf(g[k].nor), idx: buf(g[k].idx, gl.ELEMENT_ARRAY_BUFFER),
        edges: buf(g[k].edges, gl.ELEMENT_ARRAY_BUFFER), count: g[k].idx.length, edgeCount: g[k].edges.length,
      };
    });
    const grid: number[] = [];
    for (let i = -20; i <= 20; i++) {
      if (i === 0) continue;
      grid.push(i, 0, -20, i, 0, 20, -20, 0, i, 20, 0, i);
    }
    this.gridBuf = buf(new Float32Array(grid));
    this.gridCount = grid.length / 3;
    this.axisBuf = buf(new Float32Array([-60, 0, 0, 60, 0, 0, 0, 0, -60, 0, 0, 60]));
    this.skyBuf = buf(new Float32Array([-1, -1, 3, -1, -1, 3]));
    const pts: number[] = [];
    let s = 12345;
    const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < this.ptsCount; i++) pts.push((r() - 0.5) * 70, r() * 40, (r() - 0.5) * 70);
    this.ptsBuf = buf(new Float32Array(pts));
  }

  resize(w: number, h: number) {
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  render(st: DrawState) {
    const gl = this.gl;
    const W = this.canvas.width, H = this.canvas.height;
    gl.viewport(0, 0, W, H);
    const env = st.scene.env;
    const wire = st.shading === 'wire';
    const solid = st.shading === 'solid';
    const bgTop: Vec3 = solid || wire ? [0.23, 0.23, 0.23] : env.skyTop;
    const bgBottom: Vec3 = solid || wire ? [0.3, 0.3, 0.3] : env.skyBottom;
    gl.clearColor(bgBottom[0], bgBottom[1], bgBottom[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.CULL_FACE);

    // ciel
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(this.sky.prog);
    gl.uniform3fv(this.sky.u.uTop, bgTop);
    gl.uniform3fv(this.sky.u.uBottom, bgBottom);
    this.attrib(this.sky.a('aPos'), this.skyBuf, 2);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);

    const vp = viewProj(st.camera, W / H);
    const eye = cameraEye(st.camera);

    // grille + axes
    if (st.showGrid && (env.grid || solid || wire)) {
      gl.useProgram(this.line.prog);
      gl.uniformMatrix4fv(this.line.u.uVP, false, vp);
      gl.uniformMatrix4fv(this.line.u.uM, false, compose([0, 0.001, 0], [0, 0, 0], [1, 1, 1]));
      gl.uniform4fv(this.line.u.uColor, [1, 1, 1, 0.09]);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      this.attrib(this.line.a('aPos'), this.gridBuf, 3);
      gl.drawArrays(gl.LINES, 0, this.gridCount);
      this.attrib(this.line.a('aPos'), this.axisBuf, 3);
      gl.uniform4fv(this.line.u.uColor, [0.9, 0.25, 0.3, 0.9]);
      gl.drawArrays(gl.LINES, 0, 2);
      gl.uniform4fv(this.line.u.uColor, [0.45, 0.75, 0.2, 0.9]);
      gl.drawArrays(gl.LINES, 2, 2);
      gl.disable(gl.BLEND);
    }

    // maillages : opaques puis transparents
    const items: { prim: Prim; m: Mat4; color: Vec3; alpha: number; glow: number; metal: number; sel: boolean; obj: string }[] = [];
    for (const o of st.scene.objects) {
      if (o.hidden) continue;
      const a = st.appear(o.id);
      if (a <= 0.001) continue;
      const k = o.kind === 'environment' ? 1 : a;
      const bob = o.kind === 'object' && o.pos[1] > 1 ? Math.sin(st.time * 1.5 + o.pos[0]) * 0.15 : 0;
      const pos: Vec3 = [o.pos[0], o.pos[1] + bob, o.pos[2]];
      for (const q of o.parts) {
        items.push({
          prim: q.prim, m: partMatrix(pos, o.yaw, o.scale * k, q.t, q.r, q.s),
          color: solid ? (q.role === 'glow' ? [0.95, 0.95, 0.9] : [0.8, 0.8, 0.8]) : q.color,
          alpha: solid ? 1 : q.alpha * (o.kind === 'environment' ? 1 : Math.min(1, a * 1.5)),
          glow: q.mat === 'glow' && !solid ? (env.night ? 1 : 0.6) : 0,
          metal: q.mat === 'metal' ? 1 : q.mat === 'glass' ? 0.8 : 0,
          sel: st.selected === o.id, obj: o.id,
        });
      }
    }

    if (!wire) {
      gl.useProgram(this.mesh.prog);
      const u = this.mesh.u;
      gl.uniformMatrix4fv(u.uVP, false, vp);
      gl.uniform3fv(u.uLightDir, solid ? [0.4, 0.9, 0.6] : env.lightDir);
      gl.uniform3fv(u.uLightCol, solid ? [1, 1, 1] : env.lightColor);
      gl.uniform3fv(u.uAmbSky, solid ? [0.55, 0.55, 0.58] : env.ambSky);
      gl.uniform3fv(u.uAmbGround, solid ? [0.25, 0.25, 0.25] : env.ambGround);
      gl.uniform3fv(u.uCam, eye);
      gl.uniform1f(u.uFog, solid ? 0 : env.fog);
      gl.uniform3fv(u.uFogCol, env.fogColor);
      const drawMesh = (it: (typeof items)[number]) => {
        const g = this.geo[it.prim];
        gl.uniformMatrix4fv(u.uM, false, it.m);
        gl.uniformMatrix3fv(u.uN, false, normalMatrix(it.m));
        gl.uniform3fv(u.uColor, it.color);
        gl.uniform1f(u.uAlpha, it.alpha);
        gl.uniform1f(u.uGlow, it.glow);
        gl.uniform1f(u.uMetal, it.metal);
        this.attrib(this.mesh.a('aPos'), g.pos, 3);
        this.attrib(this.mesh.a('aNor'), g.nor, 3);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.idx);
        gl.drawElements(gl.TRIANGLES, g.count, gl.UNSIGNED_SHORT, 0);
      };
      items.filter((i) => i.alpha >= 0.999).forEach(drawMesh);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      items.filter((i) => i.alpha < 0.999).forEach(drawMesh);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // filaire (mode Filaire, ou contour de la sélection)
    const edgesOf = wire ? items.filter((i) => i.obj !== 'environment' || i.prim !== 'cylinder' || i.m[0] < 100) : items.filter((i) => i.sel);
    if (edgesOf.length) {
      gl.useProgram(this.line.prog);
      gl.uniformMatrix4fv(this.line.u.uVP, false, vp);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      if (!wire) gl.disable(gl.DEPTH_TEST);
      for (const it of edgesOf) {
        const g = this.geo[it.prim];
        gl.uniformMatrix4fv(this.line.u.uM, false, it.m);
        gl.uniform4fv(this.line.u.uColor, it.sel ? [1, 0.55, 0.1, wire ? 1 : 0.3] : [0.85, 0.85, 0.85, 0.55]);
        this.attrib(this.line.a('aPos'), g.pos, 3);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.edges);
        gl.drawElements(gl.LINES, g.edgeCount, gl.UNSIGNED_SHORT, 0);
      }
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
    }

    // particules
    if (!solid && !wire && env.particles) this.drawParticles(env, vp, eye, st.time);
  }

  private drawParticles(env: Env3D, vp: Mat4, eye: Vec3, time: number) {
    const gl = this.gl;
    gl.useProgram(this.pts.prog);
    const u = this.pts.u;
    gl.uniformMatrix4fv(u.uVP, false, vp);
    gl.uniform1f(u.uTime, time);
    gl.uniform3fv(u.uCam, [eye[0] * 0, 0, eye[2] * 0]);
    const kind = env.particles;
    gl.uniform1f(u.uSpeed, kind === 'rain' ? 22 : kind === 'snow' ? 1.6 : 0);
    gl.uniform1f(u.uSize, kind === 'rain' ? 2.2 : kind === 'snow' ? 3.2 : 2);
    gl.uniform4fv(u.uColor, kind === 'rain' ? [0.75, 0.8, 0.9, 0.55] : [1, 1, 1, 0.9]);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    this.attrib(this.pts.a('aPos'), this.ptsBuf, 3);
    if (kind === 'stars') {
      // étoiles : ciel lointain, fixes
      gl.uniformMatrix4fv(u.uVP, false, mul(vp, compose([0, 30, -40], [0, 0, 0], [6, 2, 4])));
    }
    gl.drawArrays(gl.POINTS, 0, this.ptsCount);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }

  private attrib(loc: number, buffer: WebGLBuffer, size: number) {
    if (loc < 0) return;
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
  }

  /** Lit un pixel du canvas (export PNG via toDataURL côté composant). */
  dataUrl() {
    return this.canvas.toDataURL('image/png');
  }
}

/** Rayon depuis la caméra à travers un point de l'écran (coordonnées normalisées -1..1). */
export function screenRay(c: Camera, aspect: number, nx: number, ny: number): { o: Vec3; d: Vec3 } {
  const eye = cameraEye(c);
  const f = [c.target[0] - eye[0], c.target[1] - eye[1], c.target[2] - eye[2]] as Vec3;
  const fl = Math.hypot(...f);
  const fw: Vec3 = [f[0] / fl, f[1] / fl, f[2] / fl];
  const right: Vec3 = [fw[2] * -1, 0, fw[0]];
  const rl = Math.hypot(...right) || 1;
  const rt: Vec3 = [right[0] / rl, 0, right[2] / rl];
  const up: Vec3 = [rt[1] * fw[2] - rt[2] * fw[1], rt[2] * fw[0] - rt[0] * fw[2], rt[0] * fw[1] - rt[1] * fw[0]];
  const th = Math.tan(c.fov / 2);
  const d: Vec3 = [fw[0] + rt[0] * nx * th * aspect + up[0] * ny * th, fw[1] + rt[1] * nx * th * aspect + up[1] * ny * th, fw[2] + rt[2] * nx * th * aspect + up[2] * ny * th];
  const dl = Math.hypot(...d);
  return { o: eye, d: [d[0] / dl, d[1] / dl, d[2] / dl] };
}
