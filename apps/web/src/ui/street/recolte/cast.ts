/** Ressources, poissons et ligne de pêche en 3D. Chaque objet a son origine au sol, ou à la surface de l'eau pour la ligne. */
import { BufferGeometry, Float32BufferAttribute, Group, Line, LineBasicNodeMaterial, Mesh, MeshBasicNodeMaterial, RingGeometry, Vector3 } from "three/webgpu";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { Matter } from "../matter";
import { castProp } from "../props";
import { fishOf } from "./catalogue";
import type { Catch } from "./fishing";
import type { Growth } from "./gather";

/** Le fichier des 42 objets ; à charger en entrant dans la région. */
export const loadHarvest = async (): Promise<Group> => (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync("/rue/recolte.glb")).scene;

export interface Cast<T> { root: Group; show(state: T, dt: number): void }
/** Une plante ou un rocher : tremble à chaque coup, disparaît une fois récolté, repousse pendant les trois dernières secondes. */
export function castResource(id: string, models: Group, matter: Matter): Cast<Growth> {
  const root = new Group(), body = castProp(models, id, matter);
  root.add(body);
  let hits = 0, sore = 9, size = 1;
  return {
    root,
    show: (growth, dt) => {
      if (growth.hits > hits) sore = 0;
      hits = growth.hits;
      sore += dt;
      const want = growth.rest > 3 ? 0 : 1 - growth.rest / 3, shake = Math.max(0, 0.35 - sore);
      size += (want - size) * Math.min(1, dt * 9);
      body.visible = size > 0.02;
      body.scale.setScalar(Math.max(0.001, size));
      body.rotation.z = Math.sin(sore * 45) * shake * 0.45;
      body.scale.y *= 1 - shake * 0.35;
    },
  };
}

/** Longueur à l'écran, en mètres : un silure géant reste plus petit que le lac. */
export const lengthOf = (cm: number): number => 0.35 + Math.sqrt(cm) * 0.075;
/** Un poisson qui ondule. `show(vitesse, dt)` ; la tête va vers +z. */
export function castFish(id: string, models: Group, matter: Matter, cm = fishOf(id)?.size[1] ?? 40): Cast<number> {
  const root = new Group(), body = castProp(models, id, matter);
  body.scale.setScalar(lengthOf(cm));
  root.add(body);
  let clock = 0;
  return { root, show: (speed, dt) => { clock += dt * (3 + speed * 9); body.rotation.y = Math.sin(clock) * 0.22; body.rotation.z = Math.sin(clock * 0.5) * 0.06; } };
}

/** Distance du flotteur devant le héros, au lancer. */
export const AFAR = 4.2;
const HAND = { x: 0.24, y: 0.75, z: 0.3 } as const;
/** Bout de la canne, dans son propre repère. */
const TIP = new Vector3(0, 1.65, 0.12);
/** Hauteur du flotteur selon ce qui se passe sous l'eau. */
export const bobOf = ({ stage, t }: Catch): number => (stage === "bite" ? -0.16 + Math.sin(t * 22) * 0.05 : stage === "nibble" ? -Math.abs(Math.sin(t * 8)) * 0.07 : Math.sin(t * 2.2) * 0.025);
/** Où est le poisson entre le large (1) et la rive (0). */
export const farOf = ({ stage, done, total }: Catch): number => (stage === "won" ? 0 : 1 - (done / total) * 0.65);

/** La canne, le fil, le flotteur, puis le poisson qui saute hors de l'eau. À poser aux pieds du héros et à tourner vers l'eau ; `drop` : hauteur de l'eau sous ses pieds. */
export function castAngler(models: Group, matter: Matter, drop = 0): Cast<Catch | null> {
  const root = new Group(), rod = castProp(models, "canne", matter), float = castProp(models, "flotteur", matter), points = new Float32BufferAttribute(new Float32Array(6), 3);
  const thread = new Line(new BufferGeometry().setAttribute("position", points), new LineBasicNodeMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 }));
  const ring = new Mesh(new RingGeometry(0.9, 1, 28).rotateX(-Math.PI / 2), new MeshBasicNodeMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false }));
  thread.frustumCulled = false;
  rod.position.set(HAND.x, HAND.y, HAND.z);
  root.add(rod, float, thread, ring);
  root.visible = false;
  const tip = new Vector3(), end = new Vector3();
  let fish: Cast<number> | null = null, far = 0;
  const clear = (): void => { fish?.root.removeFromParent(); fish = null; };
  /** Il jaillit, puis reste pendu au fil devant le héros, la tête en haut. */
  const leap = (c: Catch, z: number, dt: number): void => {
    if (!fish) { fish = castFish(c.fish, models, matter, c.cm); fish.root.rotation.order = "YXZ"; root.add(fish.root); }
    const up = Math.min(1, c.t * 1.6), long = lengthOf(c.cm), low = Math.max(0.45 - drop, tip.y - 0.35 - long * 0.5);
    fish.root.rotation.set(-1.25 * up, 0.9, 0);
    fish.root.position.set(tip.x, -drop + (low + drop) * up + Math.sin(up * Math.PI) * 0.7, z + (tip.z - z) * up);
    end.set(0, 0, long * 0.5).applyEuler(fish.root.rotation).add(fish.root.position);
    fish.show(1 - up * 0.6, dt);
  };
  return {
    root,
    show: (c, dt) => {
      root.visible = c !== null;
      if (!c) { clear(); far = 0; return; }
      far += (farOf(c) - far) * Math.min(1, dt * 4);
      const z = 1.5 + (AFAR - 1.5) * far, y = -drop + bobOf(c), pulled = c.stage === "bite" || c.stage === "pull", wave = (c.t * (pulled ? 1.6 : 0.6)) % 1;
      rod.rotation.x = 0.92 - (c.stage === "pull" ? 0.22 + Math.sin(c.t * 7) * 0.04 : 0);
      tip.copy(TIP).applyEuler(rod.rotation).add(rod.position);
      float.position.set(tip.x, y, z);
      ring.position.set(tip.x, -drop + 0.02, z);
      ring.scale.setScalar(0.12 + wave * (pulled ? 0.7 : 0.35));
      float.visible = ring.visible = c.stage !== "won";
      end.set(tip.x, y + 0.1, z);
      if (c.stage === "won") leap(c, z, dt); else clear();
      points.setXYZ(0, tip.x, tip.y, tip.z);
      points.setXYZ(1, end.x, end.y, end.z);
      points.needsUpdate = true;
    },
  };
}
