/** Ce qui pousse et coule : arbres touffus, sapins, herbe au vent, fleurs, rochers et rivière. */
import {
  BufferAttribute, BufferGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, type MeshLambertMaterial, PlaneGeometry, Quaternion, ShaderMaterial, UniformsLib,
  UniformsUtils, Vector3,
} from "three";
import { dice, Kit } from "./kit";
import { leafTexture, look, wind } from "./look";
import type { Palette } from "./palette";
import { CAMP_AT, CASTLE_AT, grassColor, heightAt, MARKET_AT, riverX, STONES_AT, toPath, toSegment, WATER_Y } from "./terrain";

/** Couloirs laissés libres entre les caméras et leur sujet (voir VIEWS dans world.ts). */
const SIGHTS = [[[-9, 26], [-5, 0]], [[-2, 25], [0, -6]], [[-8.5, 16], [-14, 1]], [[9, 13], [17, -3]]] as const;
const near = (x: number, z: number, at: { x: number; z: number }, r: number): boolean => Math.hypot(x - at.x, z - at.z) < r;

/** Terrain où un arbre peut pousser : hors rivière, lieux, chemins, pentes et vues. */
export function canPlant(x: number, z: number): boolean {
  if (Math.abs(x - riverX(z)) < 5 || toPath(x, z) < 2.3) return false;
  if (near(x, z, CASTLE_AT, 12) || near(x, z, MARKET_AT, 7.5) || near(x, z, STONES_AT, 7.5) || near(x, z, CAMP_AT, 5.5)) return false;
  if (SIGHTS.some(([a, b]) => toSegment(x, z, a, b) < 4.5)) return false;
  return Math.abs(heightAt(x + 0.6, z) - heightAt(x - 0.6, z)) < 1.5;
}

/** Feuillage en cartes : les normales partent du centre de chaque touffe, la lumière glisse donc comme sur une boule. */
function foliage(puffs: readonly (readonly [number, number, number, number])[], cards: number): BufferGeometry {
  const roll = dice(9), n = puffs.length * cards * 6, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3);
  const top = new Color(0x9ed636), mid = new Color(0x58b338), low = new Color(0x257a3c), c = new Color(), out = new Vector3(), q = new Quaternion(), v = new Vector3();
  const ys = puffs.map((p) => p[1]), min = Math.min(...ys) - 1, max = Math.max(...ys) + 1;
  let k = 0;
  for (const [px, py, pz, r] of puffs) {
    for (let i = 0; i < cards; i++) {
      const y = 1 - (2 * (i + 0.5)) / cards, a = i * 2.39996, ring = Math.sqrt(1 - y * y);
      out.set(Math.cos(a) * ring, y, Math.sin(a) * ring);
      q.setFromUnitVectors(new Vector3(0, 0, 1), out).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), roll() * 6.3)).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), (roll() - 0.5) * 1.1));
      for (const [u, w] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) {
        v.set((u - 0.5) * r * 1.5, (w - 0.5) * r * 1.5, 0).applyQuaternion(q).addScaledVector(out, r * 0.72).add(new Vector3(px, py, pz));
        v.toArray(pos, k * 3);
        out.toArray(nor, k * 3);
        uv.set([u, w], k * 2);
        const t = (v.y - min) / (max - min);
        c.copy(low).lerp(mid, Math.min(1, t * 1.9)).lerp(top, Math.max(0, t - 0.5) * 1.7).toArray(col, k * 3);
        k++;
      }
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(pos, 3));
  geo.setAttribute("normal", new BufferAttribute(nor, 3));
  geo.setAttribute("uv", new BufferAttribute(uv, 2));
  geo.setAttribute("color", new BufferAttribute(col, 3));
  return geo;
}

const trunk = (): BufferGeometry => new Kit().spin([[0.42, -0.3], [0.25, 0.2], [0.17, 1], [0.15, 1.9], [0.22, 2.3]], 0x9a6238, {}, 9)
  .tube([0.07, 0.11, 1], 0x9a6238, { at: [0.35, 1.75, 0.05], turn: [0, 0, -0.8] }, 7).geometry();
const PUFFS = [[0, 3.5, 0, 1.15], [0.95, 2.9, 0.25, 0.85], [-0.9, 3, -0.2, 0.9], [0.1, 2.8, 0.9, 0.75], [-0.1, 2.9, -0.95, 0.75]] as const;

/** Sapin cartoon : jupes superposées aux bords ondulés. */
function fir(): BufferGeometry {
  const kit = new Kit().spin([[0.3, -0.3], [0.17, 0.3], [0.13, 1.4]], 0x7c4d2e, {}, 8);
  const tones = [0x1f6f4c, 0x268357, 0x31985f, 0x46ae66];
  tones.forEach((tone, i) => {
    const r = 1.35 - i * 0.29, y = 0.75 + i * 0.82, skirt = new Kit().spin([[r * 0.35, 0.08], [r, 0], [r * 0.62, 0.42], [r * 0.26, 0.98], [0, 1.4]], tone, {}, 16).geometry();
    const pos = skirt.getAttribute("position");
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k), z = pos.getZ(k), out = Math.hypot(x, z) / r, a = Math.atan2(z, x), wave = 1 + Math.sin(a * 8 + i) * 0.09 * out;
      pos.setXYZ(k, x * wave, pos.getY(k) - out * out * 0.2 + Math.sin(a * 8 + i) * 0.07 * out, z * wave);
    }
    skirt.userData.ownUv = true;
    kit.add(skirt, tone, { at: [0, y, 0], turn: [0, i * 0.4, 0] });
  });
  return kit.geometry();
}

const boulders = (): BufferGeometry => new Kit().rock(0.6, 0x9c96a6, { size: [1.2, 0.85, 1] }).rock(0.32, 0x8b8596, { at: [0.72, -0.12, 0.25] }, 3).ball(0.42, 0x79b83f, { at: [-0.05, 0.34, 0], size: [1.15, 0.4, 0.95] }).geometry();

export interface Plant { x: number; z: number; r: number }
interface Crop { count: number; seed: number; fat: number }

function spots({ count, seed, fat }: Crop): { matrices: Matrix4[]; plants: Plant[] } {
  const roll = dice(seed), up = new Vector3(0, 1, 0), matrices: Matrix4[] = [], plants: Plant[] = [];
  for (let tries = 0; matrices.length < count && tries < count * 30; tries++) {
    const x = (roll() - 0.5) * 100, z = 26 - roll() * 78;
    if (!canPlant(x, z)) continue;
    const s = 0.85 + roll() * 0.7;
    matrices.push(new Matrix4().compose(new Vector3(x, heightAt(x, z) - 0.12, z), new Quaternion().setFromAxisAngle(up, roll() * 6.3), new Vector3(s, s * (0.9 + roll() * 0.3), s)));
    plants.push({ x, z, r: fat * s });
  }
  return { matrices, plants };
}

function crowd(shape: BufferGeometry, material: MeshLambertMaterial, matrices: readonly Matrix4[]): InstancedMesh {
  const mesh = new InstancedMesh(shape, material, matrices.length);
  matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

/** Forêt et rochers ; `plants` sert aux collisions du héros. */
export function forest(): { group: Group; plants: Plant[] } {
  const firs = spots({ count: 210, seed: 7, fat: 0.5 }), oaks = spots({ count: 85, seed: 21, fat: 0.45 }), rocks = spots({ count: 55, seed: 33, fat: 0.8 });
  const bark = look({ edge: 0.2 });
  const group = new Group().add(
    crowd(fir(), look({ sway: 0.004, edge: 0.45 }), firs.matrices), crowd(trunk(), bark, oaks.matrices),
    crowd(foliage(PUFFS, 20), look({ map: leafTexture(), leafy: true, sway: 0.006, edge: 0.06 }), oaks.matrices), crowd(boulders(), bark, rocks.matrices),
  );
  return { group, plants: [...firs.plants, ...oaks.plants, ...rocks.plants] };
}

/** Une touffe : cinq brins recourbés, sombres au pied et clairs à la pointe. */
function tuft(): BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [];
  const point = (x: number, y: number, z: number, tone: number) => { pos.push(x, y, z); nor.push(0, 1, 0); col.push(tone, tone, tone * 0.9); };
  for (let b = 0; b < 5; b++) {
    const a = b * 2.5, dx = Math.cos(a), dz = Math.sin(a), h = 0.26 + (b % 3) * 0.07, x = dx * 0.12, z = dz * 0.12, w = 0.04;
    const left: Vecs = [x - dz * w, 0, z + dx * w], right: Vecs = [x + dz * w, 0, z - dx * w];
    const ml: Vecs = [left[0] + dx * 0.05, h * 0.6, left[2] + dz * 0.05], mr: Vecs = [right[0] + dx * 0.05, h * 0.6, right[2] + dz * 0.05], tip: Vecs = [x + dx * 0.2, h, z + dz * 0.2];
    for (const [p, t] of [[left, 0.86], [right, 0.86], [mr, 1.02], [left, 0.86], [mr, 1.02], [ml, 1.02], [ml, 1.02], [mr, 1.02], [tip, 1.22]] as const) point(...p, t);
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute("normal", new BufferAttribute(new Float32Array(nor), 3));
  geo.setAttribute("color", new BufferAttribute(new Float32Array(col), 3));
  return geo;
}
type Vecs = readonly [number, number, number];

const bloom = (): BufferGeometry => {
  const kit = new Kit().tube([0.015, 0.02, 0.4], 0x4aa63a, { at: [0, 0.2, 0] }, 4).ball(0.05, 0xffd23f, { at: [0, 0.42, 0] }, 5);
  for (let i = 0; i < 5; i++) kit.ball(0.06, 0xffffff, { at: [Math.cos(i * 1.257) * 0.08, 0.41, Math.sin(i * 1.257) * 0.08], size: [1, 0.5, 1] }, 5);
  return kit.geometry();
};

const grows = (x: number, z: number): boolean => Math.abs(x - riverX(z)) > 3.9 && toPath(x, z) > 1.25 && !near(x, z, CASTLE_AT, 7.6) && !near(x, z, CAMP_AT, 3.6);

/** Allège la prairie sur un appareil lent : `share` = part de l'herbe gardée. */
export function thin(field: Group, share: number): void {
  for (const c of field.children) if (c instanceof InstancedMesh) c.count = Math.floor(c.instanceMatrix.count * share);
}

/** Prairie : l'herbe prend la couleur du sol sous elle, les fleurs poussent par taches. */
export function meadow(): Group {
  const roll = dice(17), blades: Matrix4[] = [], tints: Color[] = [], flowers: Matrix4[] = [], petals: Color[] = [], up = new Vector3(0, 1, 0);
  const hues = [0xffffff, 0xff7ab8, 0xffd23f, 0x9a7bff].map((h) => new Color(h));
  for (let i = 0; i < 13000; i++) {
    const x = (roll() - 0.5) * 62, z = 27 - roll() * 48, y = heightAt(x, z);
    const slope = Math.abs(heightAt(x + 0.5, z) - y) * 2;
    if (!grows(x, z) || slope > 0.8) continue;
    const s = 0.8 + roll() * 0.8, m = new Matrix4().compose(new Vector3(x, y - 0.03, z), new Quaternion().setFromAxisAngle(up, roll() * 6.3), new Vector3(s, s, s));
    if (i % 24 === 0) { flowers.push(m); petals.push(hues[Math.floor(roll() * 4)] as Color); continue; }
    blades.push(m);
    tints.push(grassColor(x, z));
  }
  const paint = (mesh: InstancedMesh, colors: readonly Color[]): InstancedMesh => { colors.forEach((c, i) => mesh.setColorAt(i, c)); mesh.castShadow = false; return mesh; };
  const grass = look({ sway: 0.35, edge: 0, leafy: true, shy: true });
  return new Group().add(paint(crowd(tuft(), grass, blades), tints), paint(crowd(bloom(), look({ sway: 0.25, shy: true }), flowers), petals));
}

const WATER_VERTEX = `attribute float deep; varying float vDeep; varying vec3 vWorld;
#include <fog_pars_vertex>
uniform float time;
void main() {
  vDeep = deep;
  vec3 p = position;
  p.y += sin(p.x * 1.1 + time * 1.2) * 0.04 + cos(p.z * 0.8 + time * 1.5) * 0.05;
  vWorld = p;
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const WATER_FRAGMENT = `varying float vDeep; varying vec3 vWorld;
#include <common>
#include <fog_pars_fragment>
uniform float time; uniform vec3 shallow, deepColor, foam, shine;
float cell(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float soft(vec2 p) { vec2 i = floor(p), f = smoothstep(0.0, 1.0, fract(p)); return mix(mix(cell(i), cell(i + vec2(1, 0)), f.x), mix(cell(i + vec2(0, 1)), cell(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 flow = vWorld.xz + vec2(0.0, -time * 0.55);
  float n = soft(flow * vec2(1.5, 0.8)) * 0.6 + soft(flow * vec2(3.4, 1.7) + 7.0) * 0.4;
  vec3 col = mix(shallow, deepColor, smoothstep(0.1, 1.5, vDeep));
  col += shine * smoothstep(0.66, 0.7, n) * (1.0 - smoothstep(0.7, 0.86, n)) * 0.45;
  float edge = vDeep + (n - 0.5) * 0.45 + sin(time * 1.3 + vWorld.z * 0.6) * 0.06;
  col = mix(foam, col, smoothstep(0.2, 0.26, edge));
  float line = smoothstep(0.4, 0.44, edge) * (1.0 - smoothstep(0.48, 0.52, edge));
  col = mix(col, foam, line * 0.55);
  gl_FragColor = vec4(col, 0.94);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

/** Rivière turquoise : écume au bord, reflets qui descendent le courant. */
export function river(p: Palette): Mesh<PlaneGeometry, ShaderMaterial> {
  const geo = new PlaneGeometry(36, 86, 60, 130);
  geo.rotateX(-Math.PI / 2);
  geo.translate(-5, WATER_Y, -14);
  const pos = geo.getAttribute("position"), deep = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) deep[i] = WATER_Y - heightAt(pos.getX(i), pos.getZ(i));
  geo.setAttribute("deep", new BufferAttribute(deep, 1));
  const uniforms = UniformsUtils.merge([UniformsLib.fog, { shallow: { value: new Color(p.shallow) }, deepColor: { value: new Color(p.water) }, foam: { value: new Color(p.foam) }, shine: { value: new Color(p.foam) } }]);
  uniforms.time = wind;
  return new Mesh(geo, new ShaderMaterial({ vertexShader: WATER_VERTEX, fragmentShader: WATER_FRAGMENT, uniforms, transparent: true, fog: true }));
}

