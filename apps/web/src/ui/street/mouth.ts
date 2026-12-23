/** Une bouche de dessin animé posée sur le visage : elle s'ouvre avec la voix enregistrée. */
import { CircleGeometry, DoubleSide, Group, Mesh, MeshBasicNodeMaterial, type Object3D, RingGeometry } from "three/webgpu";
import type { Who } from "./assets";
import type { Lips } from "./voice";

/** Place des lèvres dans le repère de l'os de la tête, mesurée sur les deux visages du kit. */
const FACES = { man: { y: 0.026, z: 0.119, size: 1 }, woman: { y: 0.052, z: 0.163, size: 0.82 } } as const;
const faceOf = (body: Who) => (body === "seller" || body === "walker" ? FACES.woman : FACES.man);
const inks = new Map<number, MeshBasicNodeMaterial>();
const ink = (hex: number): MeshBasicNodeMaterial => {
  const known = inks.get(hex) ?? new MeshBasicNodeMaterial({ color: hex, side: DoubleSide });
  inks.set(hex, known);
  return known;
};
function part(shape: CircleGeometry | RingGeometry, hex: number, z: number): Mesh {
  const mesh = new Mesh(shape, ink(hex));
  mesh.position.z = z;
  return mesh;
}
/** Demi-disque du haut (dents) ou du bas (langue). */
const half = (r: number, from: number): CircleGeometry => new CircleGeometry(r, 16, from, Math.PI);

export interface Mouth { root: Group; /** Lèvres voulues ; `null` : bouche fermée. */ move(lips: Lips | null, dt: number): void }
const WIDE = [0.72, 1, 1.22] as const, TALL = [1.05, 1, 0.72] as const;

export function castMouth(head: Object3D, body: Who): Mouth {
  const root = new Group(), face = faceOf(body), teeth = part(half(0.86, 0), 0xfff6ea, 0.0012), tongue = part(half(0.62, Math.PI), 0xe2606a, 0.0014);
  teeth.scale.y = 0.42;
  teeth.position.y = 0.5;
  tongue.scale.y = 0.5;
  tongue.position.y = -0.34;
  root.add(part(new RingGeometry(0.94, 1.22, 22), 0xa8503f, 0.0006), part(new CircleGeometry(1, 22), 0x3a0d12, 0.001), teeth, tongue);
  root.position.set(0, face.y, face.z);
  root.rotation.x = -0.05;
  root.visible = false;
  head.add(root);
  let open = 0, wide = 1, tall = 1;
  return {
    root,
    move: (lips, dt) => {
      const t = Math.min(1, dt * 22);
      open += ((lips?.open ?? 0) - open) * t;
      wide += ((WIDE[lips?.shape ?? 1] ?? 1) - wide) * t;
      tall += ((TALL[lips?.shape ?? 1] ?? 1) - tall) * t;
      root.visible = open > 0.07;
      root.scale.set(face.size * 0.021 * wide * (0.8 + open * 0.2), face.size * 0.0225 * tall * Math.max(0.08, open), 1);
    },
  };
}
