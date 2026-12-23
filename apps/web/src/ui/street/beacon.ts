/** La flèche discrète au-dessus de l'objectif, le rond lumineux à ses pieds, et l'objet à ramasser. */
import { ConeGeometry, Group, Mesh, MeshBasicNodeMaterial, PlaneGeometry, type Scene } from "three/webgpu";
import { color, float, smoothstep, time, uv } from "three/tsl";
import type { Target } from "./guide";
import type { Spot } from "./ground";
import type { Matter } from "./matter";
import { castProp } from "./props";

function halo(): Mesh {
  const glow = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), far = uv().sub(0.5).length().mul(2), pulse = time.mul(2.4).sin().mul(0.06);
  glow.colorNode = color(0xffd45a);
  glow.opacityNode = smoothstep(float(0.62).add(pulse), float(0.8).add(pulse), far).mul(float(1).sub(smoothstep(0.84, 1, far))).mul(0.75);
  const ring = new Mesh(new PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2), glow);
  ring.renderOrder = 2;
  return ring;
}
export interface Beacon { root: Group; point(target: Target | null, ground: number, dt: number): void }
export function castBeacon(): Beacon {
  const root = new Group(), arrow = new Group(), gold = new MeshBasicNodeMaterial({ color: 0xffc93c }), edge = new MeshBasicNodeMaterial({ color: 0x8a4a12 }), ring = halo();
  const cone = new Mesh(new ConeGeometry(0.15, 0.26, 4).rotateX(Math.PI), gold), rim = new Mesh(new ConeGeometry(0.185, 0.31, 4).rotateX(Math.PI), edge);
  rim.position.y = 0.012;
  // Bord sombre : la même pointe, plus grande, dessinée derrière.
  rim.renderOrder = -1;
  edge.depthWrite = false;
  arrow.add(rim, cone);
  root.add(arrow, ring);
  root.visible = false;
  let clock = 0;
  return {
    root,
    point: (target, ground, dt) => {
      clock += dt;
      root.visible = target !== null;
      if (!target) return;
      root.position.set(target.at.x, ground, target.at.z);
      ring.position.y = 0.05;
      arrow.position.y = target.top + Math.sin(clock * 3.2) * 0.07;
      arrow.rotation.y = clock * 1.6;
    },
  };
}

/** L'objet posé par terre tourne et brille pour qu'on le voie de loin. */
export interface Parcel { put(name: string | null, at: Spot | null, ground: number): void; step(dt: number): void }
export function castParcel(scene: Scene, props: Group, matter: Matter): Parcel {
  const root = new Group();
  let now = "", clock = 0, floor = 0;
  scene.add(root);
  return {
    put: (name, at, ground) => {
      const key = name && at ? `${name}|${at.x}|${at.z}` : "";
      if (key === now) return;
      now = key;
      root.clear();
      if (!name || !at) return;
      floor = ground;
      root.position.set(at.x, ground, at.z);
      root.add(castProp(props, name, matter));
    },
    step: (dt) => {
      clock += dt;
      root.rotation.y = clock * 1.1;
      root.position.y = floor + 0.3 + Math.sin(clock * 2.4) * 0.07;
    },
  };
}
