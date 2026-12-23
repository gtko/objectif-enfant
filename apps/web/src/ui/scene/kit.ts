/** Atelier du décor : des formes rondes, ombrées en dégradé par sommet, fondues en un maillage par matière. */
import {
  BufferAttribute, BufferGeometry, Color, DataTexture, Euler, IcosahedronGeometry, LatheGeometry, LinearFilter, Matrix4, Mesh, MeshBasicMaterial,
  type MeshLambertMaterial, Quaternion, SphereGeometry, Vector2, Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type Vec = readonly [number, number, number];
export interface Put { at?: Vec; turn?: Vec; size?: Vec }
/** Profil d'une forme tournée : couples [rayon, hauteur] de bas en haut. */
export type Profile = readonly (readonly [number, number])[];

export class Kit {
  private readonly parts: BufferGeometry[] = [];
  /** `grain` : taille en mètres d'un motif de la texture. */
  constructor(private readonly grain = 2) {}

  /** Ajoute une forme : le bas est assombri et le haut éclairci, comme une ombre peinte. */
  add(shape: BufferGeometry, color: number, { at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1] }: Put = {}): this {
    const geo = shape.index ? shape.toNonIndexed() : shape.clone();
    if (size.some((s) => s !== 1)) geo.applyMatrix4(new Matrix4().makeScale(...size));
    if (!shape.userData.ownUv) boxUv(geo, this.grain);
    shadeBy(geo, color);
    geo.applyMatrix4(new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(1, 1, 1)));
    for (const name of Object.keys(geo.attributes)) if (!["position", "normal", "uv", "color"].includes(name)) geo.deleteAttribute(name);
    this.parts.push(geo);
    return this;
  }
  box(size: Vec, color: number, put: Put = {}): this {
    return this.add(new RoundedBoxGeometry(...size, 2, Math.min(...size) * 0.22), color, put);
  }
  /** Forme tournée (tours, toits, tonneaux, troncs), lisse entre les points du profil. */
  spin(profile: Profile, color: number, put: Put = {}, sides = 20): this { return this.add(spun(profile, this.grain, sides), color, put); }
  tube([top, bottom, height]: Vec, color: number, put: Put = {}, sides = 14): this {
    const h = height / 2, r = Math.min(0.06, height * 0.2, top * 0.5 + 0.01);
    return this.spin([[0, -h], [bottom - r, -h], [bottom, -h + r], [top, h - r], [Math.max(0, top - r), h], [0, h]], color, put, sides);
  }
  cone([radius, height]: readonly [number, number], color: number, put: Put = {}, sides = 14): this {
    const h = height / 2;
    return this.spin([[0, -h], [radius * 0.92, -h], [radius, -h + height * 0.04], [radius * 0.45, 0], [radius * 0.06, h], [0, h]], color, put, sides);
  }
  ball(radius: number, color: number, put: Put = {}, sides = 14): this { return this.add(new SphereGeometry(radius, sides, Math.ceil(sides * 0.7)), color, put); }
  /** Rocher : boule bosselée, toujours la même pour une même graine. */
  rock(radius: number, color: number, put: Put = {}, seed = 1): this { return this.add(boulder(radius, seed), color, put); }

  get filled(): boolean { return this.parts.length > 0; }
  geometry(): BufferGeometry {
    if (!this.filled) return new BufferGeometry();
    const merged = mergeGeometries(this.parts);
    this.parts.forEach((p) => p.dispose());
    return merged;
  }
  mesh(material: MeshLambertMaterial): Mesh<BufferGeometry, MeshLambertMaterial> {
    const mesh = new Mesh(this.geometry(), material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
  /** Maillage lumineux (fenêtres, runes, lanternes), insensible à l'éclairage. */
  glow(): Mesh<BufferGeometry, MeshBasicMaterial> {
    return new Mesh(this.geometry(), new MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true }));
  }
}

export function spun(profile: Profile, grain: number, sides = 20): BufferGeometry {
  const geo = new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), sides).toNonIndexed();
  const wide = Math.max(...profile.map(([r]) => r)), turns = Math.max(1, Math.round((wide * Math.PI * 2) / grain));
  const uv = geo.getAttribute("uv"), pos = geo.getAttribute("position");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * turns, pos.getY(i) / grain);
  geo.userData.ownUv = true;
  return geo;
}

function boulder(radius: number, seed: number): BufferGeometry {
  const geo = new IcosahedronGeometry(radius, 3);
  const pos = geo.getAttribute("position"), v = new Vector3();
  const normals = new Float32Array(pos.count * 3);
  const swell = (p: Vector3): number => 1 + Math.sin(p.x * 2.1 + seed * 3.7) * 0.13 + Math.sin(p.y * 2.7 + seed * 1.3) * 0.11 + Math.sin(p.z * 2.4 + seed * 5.1) * 0.13;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).divideScalar(radius);
    const s = swell(v);
    v.toArray(normals, i * 3);
    pos.setXYZ(i, v.x * s * radius, v.y * s * radius, v.z * s * radius);
  }
  geo.setAttribute("normal", new BufferAttribute(normals, 3));
  return geo;
}

/** Plaque la texture selon l'axe dominant de chaque face, à l'échelle du monde. */
function boxUv(geo: BufferGeometry, grain: number): void {
  const pos = geo.getAttribute("position"), n = geo.getAttribute("normal"), uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i += 3) {
    const nx = Math.abs(n.getX(i) + n.getX(i + 1) + n.getX(i + 2)), ny = Math.abs(n.getY(i) + n.getY(i + 1) + n.getY(i + 2)), nz = Math.abs(n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2));
    for (let k = i; k < i + 3; k++) {
      const x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k);
      uv.set(ny > nx && ny > nz ? [x / grain, z / grain] : [(nx > nz ? z : x) / grain, y / grain], k * 2);
    }
  }
  geo.setAttribute("uv", new BufferAttribute(uv, 2));
}

function shadeBy(geo: BufferGeometry, color: number): void {
  geo.computeBoundingBox();
  const low = geo.boundingBox?.min.y ?? 0, high = geo.boundingBox?.max.y ?? 1;
  const pos = geo.getAttribute("position"), base = new Color(color), c = new Color(), data = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const t = (pos.getY(i) - low) / Math.max(0.001, high - low);
    c.copy(base).multiplyScalar(0.72 + t * 0.36).toArray(data, i * 3);
  }
  geo.setAttribute("color", new BufferAttribute(data, 3));
}

/** Petit disque lumineux aux bords doux : lucioles, feux d'artifice et halo du phare. */
export function halo(): DataTexture {
  const n = 32, data = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const d = Math.hypot((i % n) - 15.5, Math.floor(i / n) - 15.5) / 15.5;
    data.set([255, 255, 255, Math.round(255 * Math.max(0, 1 - d) ** 1.4)], i * 4);
  }
  const texture = new DataTexture(data, n, n);
  texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** Hasard reproductible (mulberry32) : le même paysage à chaque ouverture. */
export function dice(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
