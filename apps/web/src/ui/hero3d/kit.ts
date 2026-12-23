/** Petites briques des modèles 3D : des volumes facettés, sans texture, assemblés en code. */
import {
  BoxGeometry, BufferGeometry, ConeGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, IcosahedronGeometry, Mesh,
  MeshStandardMaterial, OctahedronGeometry, TorusGeometry, type Object3D,
} from "three";

export type Vec = readonly [number, number, number];

export interface Look {
  /** Brillance métallique, 0 (tissu) à 1 (acier). */
  metal?: number;
  /** Lueur propre : lames enchantées, yeux, cristaux. */
  glow?: number;
  opacity?: number;
}

export function paint(color: string, look: Look = {}): MeshStandardMaterial {
  const metal = look.metal ?? 0;
  const opacity = look.opacity ?? 1;
  return new MeshStandardMaterial({
    color, flatShading: true, metalness: metal * 0.55, roughness: metal > 0 ? 0.38 : 0.85, side: DoubleSide,
    emissive: color, emissiveIntensity: look.glow ?? 0, transparent: opacity < 1, opacity,
  });
}

export interface Place { at?: Vec; turn?: Vec; size?: Vec | number }

/** Pose un volume : position, rotation en radians, échelle. */
export function put<T extends Object3D>(thing: T, { at = [0, 0, 0], turn = [0, 0, 0], size = 1 }: Place): T {
  thing.position.set(...at);
  thing.rotation.set(...turn);
  if (typeof size === "number") thing.scale.setScalar(size);
  else thing.scale.set(...size);
  return thing;
}

type Skin = string | MeshStandardMaterial;
const skin = (s: Skin): MeshStandardMaterial => (typeof s === "string" ? paint(s) : s);

/** Boule facettée ; `detail` 1 = 80 faces. */
export const ball = (r: number, s: Skin, place: Place = {}, detail = 1): Mesh => put(new Mesh(new IcosahedronGeometry(r, detail), skin(s)), place);
export const box = (size: Vec, s: Skin, place: Place = {}): Mesh => put(new Mesh(new BoxGeometry(...size), skin(s)), place);
export const gem = (r: number, s: Skin, place: Place = {}): Mesh => put(new Mesh(new OctahedronGeometry(r), skin(s)), place);
export const cone = (r: number, h: number, s: Skin, place: Place = {}): Mesh => put(new Mesh(new ConeGeometry(r, h, 7), skin(s)), place);
export const ring = (r: number, tube: number, s: Skin, place: Place = {}): Mesh => put(new Mesh(new TorusGeometry(r, tube, 5, 14), skin(s)), place);
/** Tronc de cône : [rayon haut, rayon bas, hauteur]. */
export const tube = ([top, bottom, h]: Vec, s: Skin, place: Place = {}): Mesh => put(new Mesh(new CylinderGeometry(top, bottom, h, 8), skin(s)), place);

/** Surface plate à partir de points, en éventail depuis le premier (ailes, cape, feuilles). */
export function sheet(points: readonly Vec[], s: Skin, place: Place = {}): Mesh {
  const flat: number[] = [];
  for (let i = 1; i < points.length - 1; i++) {
    for (const p of [points[0], points[i], points[i + 1]]) if (p) flat.push(...p);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(flat, 3));
  geometry.computeVertexNormals();
  return put(new Mesh(geometry, skin(s)), place);
}

/** Groupe articulé : ses enfants tournent autour de son origine. */
export function joint(at: Vec, ...parts: Object3D[]): Group {
  const group = put(new Group(), { at });
  if (parts.length > 0) group.add(...parts);
  return group;
}

/** Libère la mémoire graphique d'un modèle retiré de la scène. */
export function discard(thing: Object3D): void {
  thing.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.geometry.dispose();
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.dispose();
  });
  thing.removeFromParent();
}
