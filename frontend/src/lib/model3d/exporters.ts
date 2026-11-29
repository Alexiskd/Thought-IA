/**
 * Exports de la scène 3D :
 * - script Python Blender (.py) : recrée chaque pièce avec les primitives de Blender
 *   (cube, UV sphere, cylindre, cône, tore, plan), matériaux, soleil, ciel et caméra ;
 * - fichier .obj (Y-haut, couleurs par sommet).
 */
import { geometries } from './primitives';
import { cameraEye, partMatrix, type Camera } from './renderer';
import { normalMatrix, type Mat4, type Vec3 } from './math';
import type { Scene3D } from './scene3d';

/** Repère Y-haut (ici) -> Z-haut (Blender) : (x, y, z) -> (x, -z, y). */
const C = [
  [1, 0, 0, 0],
  [0, 0, -1, 0],
  [0, 1, 0, 0],
  [0, 0, 0, 1],
];

function toRows(m: Mat4): number[][] {
  const r: number[][] = [];
  for (let i = 0; i < 4; i++) r.push([m[i], m[4 + i], m[8 + i], m[12 + i]]);
  return r;
}

function mm(a: number[][], b: number[][]) {
  return a.map((row, i) => b[0].map((_, j) => row.reduce((s, _v, k) => s + a[i][k] * b[k][j], 0)));
}

const CT = C[0].map((_, j) => C.map((row) => row[j]));
const toBlender = (m: Mat4) => mm(mm(C, toRows(m)), CT);

const lin = (c: number) => Math.pow(c, 2.2);
const f = (n: number) => (Math.abs(n) < 1e-6 ? '0' : n.toFixed(4).replace(/\.?0+$/, ''));
const safe = (s: string) => s.replace(/["\\\n]/g, ' ').slice(0, 60);

const OPS: Record<string, string> = {
  box: 'bpy.ops.mesh.primitive_cube_add(size=1)',
  sphere: 'bpy.ops.mesh.primitive_uv_sphere_add(radius=0.5, segments=24, ring_count=14)',
  cylinder: 'bpy.ops.mesh.primitive_cylinder_add(radius=0.5, depth=1, vertices=24)',
  cone: 'bpy.ops.mesh.primitive_cone_add(radius1=0.5, radius2=0, depth=1, vertices=24)',
  pyramid: 'bpy.ops.mesh.primitive_cone_add(radius1=0.7071, radius2=0, depth=1, vertices=4, rotation=(0, 0, math.pi / 4))',
  torus: 'bpy.ops.mesh.primitive_torus_add(major_radius=0.35, minor_radius=0.15)',
  plane: 'bpy.ops.mesh.primitive_plane_add(size=1)',
};

export function toBlenderScript(scene: Scene3D, camera: Camera, text: string): string {
  const rows: string[] = [];
  for (const o of scene.objects) {
    if (o.hidden) continue;
    for (const q of o.parts) {
      const M = toBlender(partMatrix(o.pos, o.yaw, o.scale, q.t, q.r, q.s));
      const mat = `(${q.color.map((c) => f(lin(c))).join(', ')})`;
      rows.push(`    ("${safe(o.label)}", "${q.prim}", ${'(' + M.map((r) => '(' + r.map(f).join(', ') + ')').join(', ') + ')'}, ${mat}, "${q.mat}", ${f(q.alpha)}),`);
    }
  }
  const eye = cameraEye(camera);
  const eb = [eye[0], -eye[2], eye[1]].map(f).join(', ');
  const tb = [camera.target[0], -camera.target[2], camera.target[1]].map(f).join(', ');
  const ld = scene.env.lightDir;
  const sky = scene.env.skyBottom.map((c) => f(lin(c))).join(', ');
  return `# Scène générée par Thought IA
# Texte : "${safe(text)}"
# Blender : onglet Scripting > Ouvrir ce fichier > Exécuter (Alt+P).
# Les objets sont créés dans une collection « Thought IA » (la scène existante est conservée).
import bpy, math
from mathutils import Matrix, Vector

PARTS = [
${rows.join('\n')}
]

OPS = {
${Object.entries(OPS).map(([k, v]) => `    "${k}": lambda: ${v},`).join('\n')}
}

root = bpy.data.collections.new("Thought IA")
bpy.context.scene.collection.children.link(root)
groups, materials = {}, {}

def material(rgb, kind, alpha):
    key = (rgb, kind, alpha)
    if key in materials:
        return materials[key]
    m = bpy.data.materials.new("TIA %s %d" % (kind, len(materials)))
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Metallic"].default_value = 0.9 if kind == "metal" else 0.0
    b.inputs["Roughness"].default_value = 0.25 if kind in ("metal", "glass") else 0.6
    if kind == "glow":
        for name in ("Emission Color", "Emission"):
            if name in b.inputs:
                b.inputs[name].default_value = (*rgb, 1)
        if "Emission Strength" in b.inputs:
            b.inputs["Emission Strength"].default_value = 3.0
    if alpha < 1:
        b.inputs["Alpha"].default_value = alpha
        try:
            m.blend_method = "BLEND"
        except Exception:
            pass
    materials[key] = m
    return m

for name, prim, matrix, rgb, kind, alpha in PARTS:
    if name not in groups:
        c = bpy.data.collections.new(name)
        root.children.link(c)
        groups[name] = c
    OPS[prim]()
    o = bpy.context.active_object
    o.name = name
    o.matrix_world = Matrix(matrix) @ o.matrix_world
    o.data.materials.append(material(rgb, kind, alpha))
    for c in list(o.users_collection):
        c.objects.unlink(o)
    groups[name].objects.link(o)

# soleil, ciel, caméra
sun = bpy.data.objects.new("TIA Soleil", bpy.data.lights.new("TIA Soleil", "SUN"))
sun.data.energy = 3
sun.rotation_euler = Vector((${f(ld[0])}, ${f(-ld[2])}, ${f(ld[1])})).to_track_quat("Z", "Y").to_euler()
root.objects.link(sun)
world = bpy.context.scene.world or bpy.data.worlds.new("World")
bpy.context.scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
if bg:
    bg.inputs[0].default_value = (${sky}, 1)
cam = bpy.data.objects.new("TIA Caméra", bpy.data.cameras.new("TIA Caméra"))
cam.location = (${eb})
cam.rotation_euler = (Vector((${tb})) - cam.location).to_track_quat("-Z", "Y").to_euler()
root.objects.link(cam)
bpy.context.scene.camera = cam
print("Thought IA : %d pièces créées" % len(PARTS))
`;
}

export function toOBJ(scene: Scene3D): string {
  const geo = geometries();
  const lines: string[] = ['# Thought IA — export OBJ (Y-haut, couleurs par sommet)'];
  let vBase = 1;
  for (const o of scene.objects) {
    if (o.hidden) continue;
    lines.push(`o ${o.label.replace(/\s+/g, '_')}`);
    for (const q of o.parts) {
      const g = geo[q.prim];
      const M = partMatrix(o.pos, o.yaw, o.scale, q.t, q.r, q.s);
      const N = normalMatrix(M);
      for (let i = 0; i < g.pos.length; i += 3) {
        const x = g.pos[i], y = g.pos[i + 1], z = g.pos[i + 2];
        const w: Vec3 = [M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]];
        lines.push(`v ${w.map(f).join(' ')} ${q.color.map(f).join(' ')}`);
      }
      for (let i = 0; i < g.nor.length; i += 3) {
        const x = g.nor[i], y = g.nor[i + 1], z = g.nor[i + 2];
        const n = [N[0] * x + N[3] * y + N[6] * z, N[1] * x + N[4] * y + N[7] * z, N[2] * x + N[5] * y + N[8] * z];
        const l = Math.hypot(n[0], n[1], n[2]) || 1;
        lines.push(`vn ${n.map((c) => f(c / l)).join(' ')}`);
      }
      for (let i = 0; i < g.idx.length; i += 3) {
        const a = g.idx[i] + vBase, b = g.idx[i + 1] + vBase, c = g.idx[i + 2] + vBase;
        lines.push(`f ${a}//${a} ${b}//${b} ${c}//${c}`);
      }
      vBase += g.pos.length / 3;
    }
  }
  return lines.join('\n');
}

export function download(name: string, content: string | Blob, type = 'text/plain') {
  const blob = typeof content === 'string' ? new Blob([content], { type }) : content;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
