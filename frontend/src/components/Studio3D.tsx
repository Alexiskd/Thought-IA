import { useEffect, useMemo, useRef, useState } from 'react';
import type { useScene3D } from '../hooks/useScene3D';
import { download, toBlenderScript, toOBJ } from '../lib/model3d/exporters';
import type { Vec3 } from '../lib/model3d/math';
import { screenRay, viewProj, Viewport, type Camera, type Shading } from '../lib/model3d/renderer';
import type { Obj3D } from '../lib/model3d/scene3d';

type Studio = ReturnType<typeof useScene3D>;

const POP_MS = 450;
const easeBack = (t: number) => {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

function frame(objects: Obj3D[]): { target: Vec3; dist: number } {
  const vis = objects.filter((o) => o.kind === 'object' && !o.hidden);
  if (!vis.length) return { target: [0, 1, 0], dist: 16 };
  const c: Vec3 = [0, 0, 0];
  vis.forEach((o) => { c[0] += o.pos[0]; c[1] += o.pos[1] + o.height / 2; c[2] += o.pos[2]; });
  c[0] /= vis.length; c[1] /= vis.length; c[2] /= vis.length;
  let r = 1;
  vis.forEach((o) => { r = Math.max(r, Math.hypot(o.pos[0] - c[0], o.pos[1] + o.height / 2 - c[1], o.pos[2] - c[2]) + Math.max(o.radius, o.height / 2)); });
  return { target: c, dist: Math.max(7, r * 2.6) };
}

export function Studio3D({ studio, text }: { studio: Studio; text: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const labels = useRef<Record<string, HTMLDivElement | null>>({});
  const vp = useRef<Viewport | null>(null);
  const cam = useRef<Camera>({ target: [0, 1, 0], yaw: 0.6, pitch: 0.38, dist: 16, fov: 0.8 });
  const auto = useRef(true);
  const born = useRef(new Map<string, number>());
  const sceneRef = useRef(studio.scene);
  const [shading, setShading] = useState<Shading>('material');
  const [grid, setGrid] = useState(true);
  const [spin, setSpin] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const opts = useRef({ shading, grid, spin, selected });
  opts.current = { shading, grid, spin, selected };
  sceneRef.current = studio.scene;

  // nouveaux objets : animation d'apparition
  useEffect(() => {
    const now = performance.now();
    const ids = new Set(studio.scene.objects.map((o) => o.id));
    for (const id of ids) if (!born.current.has(id)) born.current.set(id, now);
    for (const id of [...born.current.keys()]) if (!ids.has(id)) born.current.delete(id);
    if (selected && !ids.has(selected)) setSelected(null);
  }, [studio.scene, selected]);

  // boucle de rendu
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    try {
      vp.current = new Viewport(c);
    } catch (e) {
      setError((e as Error).message);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const loop = (now: number) => {
      const v = vp.current!;
      const box = c.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      v.resize(Math.max(1, Math.round(box.width * dpr)), Math.max(1, Math.round(box.height * dpr)));
      const scene = sceneRef.current;
      const o = opts.current;
      const cm = cam.current;
      if (auto.current) {
        const fr = frame(scene.objects);
        for (let i = 0; i < 3; i++) cm.target[i] += (fr.target[i] - cm.target[i]) * 0.06;
        cm.dist += (fr.dist - cm.dist) * 0.06;
      }
      if (o.spin) cm.yaw += 0.004;
      v.render({
        scene, camera: cm, shading: o.shading, selected: o.selected, time: (now - t0) / 1000, showGrid: o.grid,
        appear: (id) => {
          const b = born.current.get(id);
          return b === undefined ? 1 : easeBack(Math.min(1, Math.max(0, (now - b) / POP_MS)));
        },
      });
      // étiquettes
      const m = viewProj(cm, box.width / Math.max(1, box.height));
      for (const ob of scene.objects) {
        const el = labels.current[ob.id];
        if (!el) continue;
        const p: Vec3 = [ob.pos[0], ob.pos[1] + ob.height + 0.4, ob.pos[2]];
        const x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12];
        const y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13];
        const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
        if (w <= 0 || ob.hidden) { el.style.display = 'none'; continue; }
        el.style.display = '';
        el.style.transform = `translate(${((x / w) * 0.5 + 0.5) * box.width}px, ${(1 - ((y / w) * 0.5 + 0.5)) * box.height}px) translate(-50%, -100%)`;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  // interactions façon Blender : glisser = orbite, Maj/clic droit = panoramique, molette = zoom,
  // glisser l'objet sélectionné = le déplacer au sol
  const drag = useRef<{ x: number; y: number; mode: 'orbit' | 'pan' | 'move'; moved: boolean; ground?: Vec3 } | null>(null);
  const ndc = (e: { clientX: number; clientY: number }) => {
    const r = canvas.current!.getBoundingClientRect();
    return { nx: ((e.clientX - r.left) / r.width) * 2 - 1, ny: 1 - ((e.clientY - r.top) / r.height) * 2, aspect: r.width / r.height };
  };
  const pick = (e: { clientX: number; clientY: number }) => {
    const { nx, ny, aspect } = ndc(e);
    const { o, d } = screenRay(cam.current, aspect, nx, ny);
    let best: string | null = null, bestT = Infinity;
    for (const ob of sceneRef.current.objects) {
      if (ob.kind !== 'object' || ob.hidden) continue;
      const c: Vec3 = [ob.pos[0], ob.pos[1] + ob.height / 2, ob.pos[2]];
      const r = Math.max(ob.radius * 0.8, ob.height / 2, 0.4);
      const oc: Vec3 = [o[0] - c[0], o[1] - c[1], o[2] - c[2]];
      const b = oc[0] * d[0] + oc[1] * d[1] + oc[2] * d[2];
      const disc = b * b - (oc[0] ** 2 + oc[1] ** 2 + oc[2] ** 2 - r * r);
      if (disc < 0) continue;
      const t = -b - Math.sqrt(disc);
      if (t > 0 && t < bestT) { bestT = t; best = ob.id; }
    }
    return best;
  };
  const groundAt = (e: { clientX: number; clientY: number }, y: number): Vec3 | undefined => {
    const { nx, ny, aspect } = ndc(e);
    const { o, d } = screenRay(cam.current, aspect, nx, ny);
    if (Math.abs(d[1]) < 1e-4) return undefined;
    const t = (y - o[1]) / d[1];
    return t > 0 ? [o[0] + d[0] * t, y, o[2] + d[2] * t] : undefined;
  };

  const sel = useMemo(() => studio.scene.objects.find((o) => o.id === selected) ?? null, [studio.scene, selected]);
  const objects = studio.scene.objects.filter((o) => o.kind === 'object');
  const env = studio.scene.objects.find((o) => o.kind === 'environment');
  const bl = sel ? [sel.pos[0], -sel.pos[2], sel.pos[1]] : null; // coordonnées Blender (Z haut)

  const exportPy = () => download('thought-ia-scene.py', toBlenderScript(studio.scene, cam.current, text), 'text/x-python');
  const exportObj = () => download('thought-ia-scene.obj', toOBJ(studio.scene), 'model/obj');
  const exportPng = () => {
    const url = vp.current?.dataUrl();
    if (url) fetch(url).then((r) => r.blob()).then((b) => download('thought-ia-rendu.png', b));
  };

  return (
    <div className="studio3d">
      <div className="s3-toolbar">
        <div className="s3-group">
          {(['solid', 'material', 'wire'] as Shading[]).map((s) => (
            <button key={s} type="button" className={shading === s ? 'is-on' : ''} onClick={() => setShading(s)}>
              {s === 'solid' ? 'Solide' : s === 'material' ? 'Matériau' : 'Filaire'}
            </button>
          ))}
        </div>
        <div className="s3-group">
          <button type="button" className={grid ? 'is-on' : ''} onClick={() => setGrid(!grid)}>Grille</button>
          <button type="button" className={spin ? 'is-on' : ''} onClick={() => setSpin(!spin)}>Rotation auto</button>
          <button type="button" onClick={() => { auto.current = true; }}>Recadrer</button>
        </div>
        <div className="spacer" />
        <div className="s3-group">
          <button type="button" onClick={exportPy} title="Script Python à exécuter dans Blender (onglet Scripting)">⬇ Script Blender</button>
          <button type="button" onClick={exportObj}>⬇ .obj</button>
          <button type="button" onClick={exportPng}>⬇ PNG</button>
        </div>
      </div>

      <div className="s3-body">
        <aside className="s3-panel">
          <h4>Outliner</h4>
          <ul className="outliner">
            <li className="ol-root">▾ Scène</li>
            {env && (
              <li className={`ol-item ${env.hidden ? 'is-hidden' : ''}`}>
                <span className="ol-icon">▦</span> Décor
                <button type="button" onClick={() => studio.toggle('environment')}>{env.hidden ? '◌' : '●'}</button>
              </li>
            )}
            {objects.map((o) => (
              <li key={o.id} className={`ol-item ${selected === o.id ? 'is-selected' : ''} ${o.hidden ? 'is-hidden' : ''}`} onClick={() => setSelected(o.id)}>
                <span className="ol-icon">{o.known ? '△' : '?'}</span> {o.label}
                <button type="button" onClick={(e) => { e.stopPropagation(); studio.toggle(o.id); }}>{o.hidden ? '◌' : '●'}</button>
              </li>
            ))}
            {!objects.length && <li className="ol-empty">Chaque nom tapé ajoute un objet</li>}
          </ul>
        </aside>

        <div className="s3-view" ref={wrap}>
          <canvas
            ref={canvas}
            className="s3-canvas"
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              const hit = pick(e);
              const mode = e.button === 2 || e.shiftKey ? 'pan' : hit && hit === selected ? 'move' : 'orbit';
              const ob = sceneRef.current.objects.find((o) => o.id === hit);
              drag.current = { x: e.clientX, y: e.clientY, mode, moved: false, ground: mode === 'move' && ob ? groundAt(e, ob.pos[1]) : undefined };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (!d) return;
              const dx = e.clientX - d.x, dy = e.clientY - d.y;
              if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true;
              const c = cam.current;
              if (d.mode === 'orbit') {
                auto.current = false;
                c.yaw -= dx * 0.008;
                c.pitch = Math.min(1.5, Math.max(-0.2, c.pitch + dy * 0.006));
              } else if (d.mode === 'pan') {
                auto.current = false;
                const s = c.dist * 0.0018;
                c.target = [c.target[0] - Math.cos(c.yaw) * dx * s, c.target[1] + dy * s, c.target[2] + Math.sin(c.yaw) * dx * s];
              } else if (d.mode === 'move' && selected) {
                const ob = sceneRef.current.objects.find((o) => o.id === selected);
                const g = ob ? groundAt(e, ob.pos[1]) : undefined;
                if (g && d.ground) {
                  studio.move(selected, g[0] - d.ground[0], g[2] - d.ground[2]);
                  d.ground = g;
                }
              }
              d.x = e.clientX;
              d.y = e.clientY;
            }}
            onPointerUp={(e) => {
              const d = drag.current;
              drag.current = null;
              if (d && !d.moved) setSelected(pick(e));
            }}
            onWheel={(e) => {
              auto.current = false;
              cam.current.dist = Math.min(300, Math.max(2, cam.current.dist * (e.deltaY > 0 ? 1.1 : 1 / 1.1)));
            }}
            onDoubleClick={() => { auto.current = true; }}
          />
          <div className="s3-labels">
            {objects.map((o) => (
              <div key={o.id} ref={(el) => { labels.current[o.id] = el; }} className={`s3-label ${selected === o.id ? 'is-selected' : ''}`}>
                {o.label}{!o.known && <i title="Modèle générique : mot inconnu de la bibliothèque 3D"> ?</i>}
              </div>
            ))}
          </div>
          {error && <div className="badge badge-error">{error}</div>}
          <div className="s3-hint">Glisser : orbite · Maj / clic droit : déplacer la vue · Molette : zoom · Glisser l'objet sélectionné : le déplacer</div>
          <div className="s3-axes"><b className="ax-x">X</b> <b className="ax-y">Y</b> <b className="ax-z">Z</b> · Z vers le haut</div>
        </div>

        <aside className="s3-panel">
          <h4>Propriétés</h4>
          {sel && bl ? (
            <div className="props">
              <p className="props-name">{sel.label}</p>
              <dl>
                <dt>Position</dt>
                <dd>X {bl[0].toFixed(2)} · Y {bl[1].toFixed(2)} · Z {bl[2].toFixed(2)} m</dd>
                <dt>Rotation Z</dt>
                <dd>{((sel.yaw * 180) / Math.PI).toFixed(0)}°</dd>
                <dt>Échelle</dt>
                <dd>{sel.scale.toFixed(2)}</dd>
                <dt>Pièces</dt>
                <dd>{sel.parts.length} primitives</dd>
              </dl>
              <div className="props-grid">
                <button type="button" onClick={() => studio.move(sel.id, -0.5, 0)}>← X</button>
                <button type="button" onClick={() => studio.move(sel.id, 0.5, 0)}>X →</button>
                <button type="button" onClick={() => studio.move(sel.id, 0, -0.5)}>Y +</button>
                <button type="button" onClick={() => studio.move(sel.id, 0, 0.5)}>Y −</button>
                <button type="button" onClick={() => studio.lift(sel.id, 0.5)}>Z +</button>
                <button type="button" onClick={() => studio.lift(sel.id, -0.5)}>Z −</button>
                <button type="button" onClick={() => studio.rotate(sel.id, Math.PI / 12)}>↺ 15°</button>
                <button type="button" onClick={() => studio.rotate(sel.id, -Math.PI / 12)}>↻ 15°</button>
                <button type="button" onClick={() => studio.resize(sel.id, 1.15)}>Échelle +</button>
                <button type="button" onClick={() => studio.resize(sel.id, 1 / 1.15)}>Échelle −</button>
              </div>
              <button type="button" className="ghost small" onClick={() => studio.toggle(sel.id)}>{sel.hidden ? 'Afficher' : 'Masquer'}</button>
            </div>
          ) : (
            <p className="muted small-text">Cliquez un objet dans la vue ou l'Outliner.</p>
          )}
          <button type="button" className="ghost small reset" onClick={studio.reset}>Réinitialiser les transformations</button>
        </aside>
      </div>
    </div>
  );
}
