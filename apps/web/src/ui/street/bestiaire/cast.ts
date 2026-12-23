/** Les bêtes à l'écran. Chaque modèle de bestiaire.glb est un arbre de pièces nommées « espèce-pièce », articulées autour de leur origine. */
import { type Color, Group, type Material, Mesh, MeshBasicMaterial, type Object3D, SphereGeometry } from "three/webgpu";
import type { Matter } from "../matter";
import { poseOf, tempoOf } from "./pose";
import type { Beast, Shot } from "./rules";
import { type Boss, bossOf, type SpeciesId } from "./species";

export interface BeastActor { root: Group; show(beast: Beast, dt: number): void }
/** Couleur de la boule lancée. */
const BALLS: Partial<Readonly<Record<SpeciesId, number>>> = { champignon: 0xffc06a, araignee: 0xf4f0ff, feufollet: 0x7fe8ff, serpent: 0xa8f05a, cactus: 0xff8ac0, dragonnet: 0xff8a2a };
/** Une seule forme pour toutes les boules, une seule matière par couleur. */
const BALL = new SphereGeometry(0.16, 14, 10), PAINTS = new Map<number, MeshBasicMaterial>();
function ballOf(kind: SpeciesId): Mesh {
  const dye = BALLS[kind] ?? 0xffffff, paint = PAINTS.get(dye) ?? new MeshBasicMaterial({ color: dye }), ball = new Mesh(BALL, paint);
  PAINTS.set(dye, paint);
  ball.visible = false;
  return ball;
}

/** Matière teintée d'un chef ; une seule copie par teinte et par matière. */
type Dye = NonNullable<Boss["tint"]>;
const tinted = new WeakMap<Material, Map<Dye, Material>>();
function tint(from: Material, dye: Dye): Material {
  const known = tinted.get(from) ?? new Map<Dye, Material>(), found = known.get(dye);
  if (found) return found;
  const made = from.clone() as Material & { color?: Color };
  made.color?.setRGB(...dye);
  known.set(dye, made);
  tinted.set(from, known);
  return made;
}
function dress(root: Object3D, matter: Matter, dye?: Dye): void {
  root.traverse((o) => {
    if (!("isMesh" in o)) return;
    const mesh = o as Mesh, kind = (mesh.material as Material).name, plain = matter(kind);
    mesh.material = dye !== undefined && (kind === "MI_Beast" || (dye === GILT && kind !== "MI_Glow")) ? tint(plain, dye) : plain;
    mesh.castShadow = kind !== "MI_Jelly" && kind !== "MI_Glow";
    mesh.receiveShadow = true;
  });
}
const copyOf = (models: Group, name: string): Object3D => models.getObjectByName(name)?.clone(true) ?? new Group();

/** Les pièces d'un modèle, par nom court : « head », « leg-fl »… */
function partsOf(body: Object3D, model: string): Map<string, Object3D> {
  const parts = new Map<string, Object3D>();
  body.traverse((o) => { if (o.name.startsWith(`${model}-`) && !o.name.endsWith("-m")) parts.set(o.name.slice(model.length + 1), o); });
  return parts;
}
function crown(boss: Boss, models: Group, matter: Matter, parts: Map<string, Object3D>): void {
  const head = parts.get("head");
  if (!boss.crown || !head) return;
  const made = copyOf(models, "couronne"), [y, z, size] = boss.crown;
  dress(made, matter);
  made.scale.setScalar(size);
  // La hauteur est donnée dans le repère du modèle ; la tête a sa propre origine.
  made.position.set(0, y - head.position.y, z - head.position.z);
  head.add(made);
}

/** Une secousse courte quand la bête prend un coup. */
const shake = (sore: number): number => (sore < 0.3 ? Math.sin(sore * 60) * (0.3 - sore) * 0.4 : 0);
/** La bête vaincue rapetisse en tournant, puis disparaît. */
const fade = (b: Beast): number => (b.mode === "gone" ? Math.max(0, 1 - b.t * 2.2) : 1);
/** Place la boule, qui vit dans le monde, à l'intérieur du repère de la bête. */
function throwBall(ball: Mesh, shot: Shot | null, b: Beast, scale: number): void {
  ball.visible = shot !== null;
  if (!shot) return;
  const dx = shot.at.x - b.at.x, dz = shot.at.z - b.at.z, c = Math.cos(b.heading), s = Math.sin(b.heading);
  ball.position.set((dx * c - dz * s) / scale, (0.6 - b.y) / scale, (dx * s + dz * c) / scale);
  ball.scale.setScalar((1 + Math.sin(shot.t * 20) * 0.12) * (scale > 1.4 ? 1.6 : 1) / scale);
}

/** Se donne à la place d'un chef pour obtenir la version dorée. */
export const GOLDEN = "doree";
const GILT: Dye = [4.6, 2.5, 0.2];
/** Fabrique une bête : `models` est la scène de bestiaire.glb, `boss` l'identifiant d'un chef. */
export function castBestiary(kind: SpeciesId, models: Group, matter: Matter, boss?: string): BeastActor {
  const chief = bossOf(boss), model = chief?.model ?? kind, size = chief?.scale ?? 1, root = new Group(), whole = new Group(), body = copyOf(models, model), parts = partsOf(body, model);
  dress(body, matter, boss === GOLDEN ? GILT : chief?.tint);
  if (chief) crown(chief, models, matter, parts);
  const ball = ballOf(kind);
  root.add(whole.add(body), ball);
  let stride = 0, clock = 0;
  return {
    root,
    show: (b, dt) => {
      clock += dt;
      stride += (dt * tempoOf(b)) / Math.sqrt(size);
      const pose = poseOf(b, { stride, clock: clock + b.seed * 1.7 }), left = fade(b), wide = 1 / Math.sqrt(pose.tall);
      root.position.set(b.at.x + shake(b.sore) + (b.mode === "aim" ? Math.sin(clock * 70) * 0.012 : 0), b.y, b.at.z);
      root.rotation.y = b.heading;
      root.scale.setScalar(size);
      root.visible = left > 0.02;
      whole.position.y = pose.lift;
      whole.rotation.set(pose.lean, (1 - left) * 5, pose.roll);
      whole.scale.set(left * wide, left * pose.tall, left * wide);
      for (const [name, turn] of Object.entries(pose.parts)) parts.get(name)?.rotation.set(...turn);
      throwBall(ball, b.shot, b, size);
    },
  };
}
