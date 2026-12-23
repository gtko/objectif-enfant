/** Atelier low-poly : des formes simples, colorées par sommet puis fondues en un seul maillage (un seul appel de dessin). */
import {
  BoxGeometry, BufferAttribute, type BufferGeometry, Color, ConeGeometry, CylinderGeometry, DataTexture, Euler, IcosahedronGeometry, LinearFilter, Matrix4, Mesh,
  MeshBasicMaterial, MeshLambertMaterial, Quaternion, Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type Vec = readonly [number, number, number];
export interface Put { at?: Vec; turn?: Vec; size?: Vec }

export class Kit {
  private readonly parts: BufferGeometry[] = [];

  /** Ajoute une forme : couleur, position, rotation, échelle. */
  add(shape: BufferGeometry, color: number, { at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1] }: Put = {}): this {
    const geo = shape.index ? shape.toNonIndexed() : shape;
    for (const name of Object.keys(geo.attributes)) if (name !== "position" && name !== "normal") geo.deleteAttribute(name);
    geo.applyMatrix4(new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(...size)));
    this.parts.push(paint(geo, color));
    return this;
  }
  box(size: Vec, color: number, put: Put = {}): this { return this.add(new BoxGeometry(...size), color, put); }
  /** Tronc de cône : rayon haut, rayon bas, hauteur, nombre de côtés. */
  tube([top, bottom, height, sides]: readonly [number, number, number, number], color: number, put: Put = {}): this {
    return this.add(new CylinderGeometry(top, bottom, height, sides), color, put);
  }
  cone([radius, height, sides]: Vec, color: number, put: Put = {}): this { return this.add(new ConeGeometry(radius, height, sides), color, put); }
  rock(radius: number, color: number, put: Put = {}): this { return this.add(new IcosahedronGeometry(radius, 0), color, put); }

  geometry(): BufferGeometry {
    const merged = mergeGeometries(this.parts);
    this.parts.forEach((p) => p.dispose());
    return merged;
  }
  /** Maillage éclairé, à facettes, qui projette et reçoit les ombres. */
  mesh(): Mesh<BufferGeometry, MeshLambertMaterial> {
    const mesh = new Mesh(this.geometry(), new MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
  /** Maillage lumineux (fenêtres, runes, lanternes), insensible à l'éclairage. */
  glow(): Mesh<BufferGeometry, MeshBasicMaterial> {
    return new Mesh(this.geometry(), new MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true }));
  }
}

export function paint(geo: BufferGeometry, color: number): BufferGeometry {
  const c = new Color(color);
  const count = geo.getAttribute("position").count;
  const data = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) c.toArray(data, i * 3);
  geo.setAttribute("color", new BufferAttribute(data, 3));
  return geo;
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
