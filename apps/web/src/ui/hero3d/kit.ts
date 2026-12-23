/** Petites briques des modèles 3D : des volumes lisses aux couleurs vives, éclairés comme un dessin animé. */
import {
  BufferGeometry, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, FrontSide, Group, LatheGeometry, Mesh,
  MeshStandardMaterial, OctahedronGeometry, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3, type Object3D,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { carve, type Lump, type Vec } from "./sculpt";

export type { Vec } from "./sculpt";

export interface Look {
  /** Brillance métallique, 0 (tissu) à 1 (acier). */
  metal?: number;
  /** Lueur propre : lames enchantées, yeux, cristaux. */
  glow?: number;
  opacity?: number;
  /** Visible des deux côtés : capes, ailes. */
  thin?: boolean;
  /** Peau : ombres adoucies, teint chaud. */
  soft?: boolean;
}

/** Liseré clair sur les bords et reflets de ciel sur le métal : l'éclairage dessin animé, dans n'importe quelle scène. */
const RIM = /* glsl */ `
  float edge = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
  vec3 upView = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  float high = dot(normal, upView) * 0.5 + 0.5;
  outgoingLight += (diffuseColor.rgb * 0.55 + vec3(0.16, 0.22, 0.34)) * edge * high * 0.9;
  vec3 bounce = reflect(-normalize(vViewPosition), normal);
  float sky = dot(bounce, upView);
  vec3 mirror = mix(vec3(0.16, 0.13, 0.22), vec3(0.75, 0.9, 1.15), smoothstep(-0.15, 0.35, sky)) + vec3(1.0, 0.95, 0.85) * smoothstep(0.72, 0.8, sky);
  outgoingLight += diffuseColor.rgb * mirror * metalnessFactor * 0.85;
  #include <opaque_fragment>`;

export function paint(color: string, look: Look = {}): MeshStandardMaterial {
  const metal = look.metal ?? 0;
  const opacity = look.opacity ?? 1;
  const material = new MeshStandardMaterial({
    color, metalness: metal * 0.6, roughness: metal > 0 ? 0.32 : 0.72, side: look.thin ? DoubleSide : FrontSide,
    emissive: color, emissiveIntensity: look.glow ?? (look.soft ? 0.16 : 0), transparent: opacity < 1, opacity,
  });
  material.userData.soft = look.soft ?? false;
  material.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", RIM); };
  material.customProgramCacheKey = () => "oe-rim";
  return material;
}

/** La même teinte, plus claire (positif) ou plus sombre (négatif). */
export function tone(color: string, by: number): string {
  const c = new Color(color).offsetHSL(by * -0.06, by < 0 ? 0.04 : 0, by);
  return `#${c.getHexString()}`;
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

export type Skin = string | MeshStandardMaterial;

/** Dégradé peint : le haut du volume est plus clair que le bas. `lift` l'atténue (0 = plein effet). */
function gradient(geometry: BufferGeometry, lift: number): void {
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const spots = geometry.getAttribute("position");
  const baked = geometry.getAttribute("color");
  const low = box?.min.y ?? 0;
  const tall = Math.max(1e-4, (box?.max.y ?? 1) - low);
  const tones: number[] = [];
  for (let i = 0; i < spots.count; i++) {
    const t = lift + (1 - lift) * (0.7 + 0.36 * ((spots.getY(i) - low) / tall)) * (baked ? baked.getX(i) : 1);
    tones.push(t, t, t);
  }
  geometry.setAttribute("color", new Float32BufferAttribute(tones, 3));
}

export function solid(geometry: BufferGeometry, s: Skin, place: Place = {}): Mesh {
  const material = typeof s === "string" ? paint(s) : s;
  gradient(geometry, material.userData.soft === true ? 0.6 : 0);
  material.vertexColors = true;
  const mesh = put(new Mesh(geometry, material), place);
  mesh.castShadow = !material.transparent;
  mesh.receiveShadow = !material.transparent;
  return mesh;
}

export interface Clay { k?: number; cell?: number }
/** Volumes fondus ensemble (visages, muscles, tissus gonflés). */
export const clay = (s: Skin, lumps: readonly Lump[], { k = 0.05, cell = 0.02 }: Clay = {}, place: Place = {}): Mesh => solid(carve(lumps, k, cell), s, place);

export const ball = (r: number, s: Skin, place: Place = {}): Mesh => solid(new SphereGeometry(r, r > 0.2 ? 32 : 18, r > 0.2 ? 24 : 14), s, place);
export const box = (size: Vec, s: Skin, place: Place = {}): Mesh => solid(new RoundedBoxGeometry(...size, 3, Math.min(...size) * 0.35), s, place);
/** Cristal : le seul volume taillé à facettes. */
export const gem = (r: number, s: Skin, place: Place = {}): Mesh => solid(new OctahedronGeometry(r), s, place);
export const cone = (r: number, h: number, s: Skin, place: Place = {}): Mesh => solid(new ConeGeometry(r, h, 20, 4), s, place);
export const ring = (r: number, thick: number, s: Skin, place: Place = {}): Mesh => solid(new TorusGeometry(r, thick, 12, 40), s, place);
/** Tronc de cône : [rayon haut, rayon bas, hauteur]. */
export const tube = ([top, bottom, h]: Vec, s: Skin, place: Place = {}): Mesh => solid(new CylinderGeometry(top, bottom, h, 24, 3), s, place);
/** Pièce tournée comme au tour de potier : une suite de [rayon, hauteur], de bas en haut. */
export const turned = (profile: readonly (readonly [number, number])[], s: Skin, place: Place = {}): Mesh =>
  solid(new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), 32), s, place);

/** Grille de points reliés, à partir d'une fonction de (u, v) entre 0 et 1. */
function weave(at: (u: number, v: number) => Vec, across: number, along: number): BufferGeometry {
  const [points, uvs, faces]: [number[], number[], number[]] = [[], [], []];
  for (let j = 0; j <= along; j++) for (let i = 0; i <= across; i++) {
    points.push(...at(i / across, j / along));
    uvs.push(i / across, j / along);
    if (i === across || j === along) continue;
    const a = j * (across + 1) + i;
    faces.push(a, a + 1, a + across + 2, a, a + across + 2, a + across + 1);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(points, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

/** Tissu souple : cape, écharpe, aile. */
export const drape = (at: (u: number, v: number) => Vec, s: Skin, place: Place = {}): Mesh => {
  const material = typeof s === "string" ? paint(s, { thin: true }) : s;
  material.side = DoubleSide;
  return solid(weave(at, 14, 14), material, place);
};
export { weave };

/** Mèche, corne ou plume : un volume qui suit des points et finit en pointe. `flat` l'aplatit. */
export function lock(points: readonly Vec[], r: number, s: Skin, flat = 0.6): Mesh {
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)));
  const [steps, sides] = [12, 10];
  const frames = curve.computeFrenetFrames(steps, false);
  const at = (u: number, v: number): Vec => {
    const j = Math.round(v * steps);
    const [n, b, p] = [frames.normals[j] as Vector3, frames.binormals[j] as Vector3, curve.getPoint(v)];
    const wide = r * Math.min(1, 0.55 + v * 2) * Math.pow(Math.max(0, 1 - v), 0.7);
    const [c, d] = [Math.cos(u * Math.PI * 2) * wide * flat, Math.sin(u * Math.PI * 2) * wide];
    return [p.x + n.x * c + b.x * d, p.y + n.y * c + b.y * d, p.z + n.z * c + b.z * d];
  };
  const material = typeof s === "string" ? paint(s) : s;
  material.side = DoubleSide;
  return solid(weave(at, sides, steps), material);
}

/** Baguette souple d'épaisseur constante qui suit des points : liserés, manches, bords dorés. */
export function limbs(s: Skin, points: readonly Vec[], r: number): Mesh {
  return solid(new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), 20, r, 10), s);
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
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      (m as MeshStandardMaterial).map?.dispose();
      m.dispose();
    }
  });
  thing.removeFromParent();
}
