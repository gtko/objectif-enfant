/** Les bêtes à l'écran. Chaque modèle de bestiaire.glb est une peau d'un seul tenant sur un squelette, dont les os se nomment « espèce-os ». */
import { type Color, Group, type Material, Mesh, MeshBasicMaterial, type Object3D, SphereGeometry } from "three/webgpu";
import type { Matter } from "../matter";
import { bendTo, copyOf, type Skeleton, skeletonOf } from "./bones";
import { cadence } from "./gait";
import { ease, follow, type Motion, rest } from "./motion";
import { dustOf, starsOf } from "./dust";
import { fadeOf, POOF, poseOf, stepOf } from "./pose";
import { castEffects } from "./puffs";
import type { Beast, Mode, Shot } from "./rules";
import { between, type Sheet } from "./sheet";
import { type Boss, bossOf, type SpeciesId, speciesOf } from "./species";

export interface BeastActor { root: Group; /** De combien son dos monte ou descend en ce moment, pour celui qui la monte. */ bob: number; show(beast: Beast, dt: number): void }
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
const modelOf = (models: Group, name: string): Object3D => { const model = models.getObjectByName(name); return model ? copyOf(model) : new Group(); };

function crown(boss: Boss, models: Group, matter: Matter, { joints }: Skeleton): void {
  const head = joints.get("head");
  if (!boss.crown || !head) return;
  const made = modelOf(models, "couronne"), [y, z, size] = boss.crown;
  dress(made, matter);
  made.scale.setScalar(size);
  // La hauteur est donnée dans le repère du modèle ; la tête a sa propre origine.
  made.position.set(-head.at.x, y - head.at.y, z - head.at.z);
  head.node.add(made);
}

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
/** Un tour complet revient au même : on évite de le défaire pendant le fondu. */
const unwind = (sheet: Sheet): Sheet => { const body = sheet.body; return body ? { ...sheet, body: [body[0], Math.atan2(Math.sin(body[1]), Math.cos(body[1])), body[2]] } : sheet; };

/** Fabrique une bête : `models` est la scène de bestiaire.glb, `boss` l'identifiant d'un chef. */
export function castBestiary(kind: SpeciesId, models: Group, matter: Matter, boss?: string): BeastActor {
  const chief = bossOf(boss), model = chief?.model ?? kind, size = chief?.scale ?? 1, root = new Group(), whole = new Group(), body = modelOf(models, model), bones = skeletonOf(body, model), step = stepOf(chief?.gait ?? speciesOf(kind).gait, model), ball = ballOf(kind), effects = castEffects();
  dress(body, matter, boss === GOLDEN ? GILT : chief?.tint);
  if (chief) crown(chief, models, matter, bones);
  root.add(whole.add(body), ball, effects.root);
  const peak = Math.max(0.5, ...[...bones.joints.values()].map(({ at }) => at.y)) + 0.4, pace = (speed: number, spin: number): number => cadence(step, bones.build.hip, speed, spin);
  let motion: Motion | null = null, now: Sheet = {}, from: Sheet = {}, mode: Mode | null = null, t = 0, blend = 1;
  const actor: BeastActor = {
    root, bob: 0,
    show: (b, dt) => {
      motion = follow(motion ?? rest(b.seed), b, { dt, size, cadence: pace });
      if (mode !== null && b.mode !== mode) { from = unwind(now); blend = 0; }
      effects.add(dustOf(b, { mode: mode ?? b.mode, t: b.mode === mode ? t : mode === null ? b.t : 0 }, size));
      mode = b.mode;
      t = b.t;
      blend = Math.min(1, blend + dt / fadeOf(b.mode));
      now = between(from, poseOf(b, motion, bones.build), ease(blend));
      const [lift, roll] = now.whole ?? [0, 0, 0], [tall, wide, left] = now.shape ?? [0, 0, 0], full = Math.max(0, 1 + left);
      root.position.set(b.at.x, b.y, b.at.z);
      root.rotation.y = b.heading;
      root.scale.setScalar(size);
      root.visible = b.mode !== "gone" || b.t < POOF + 0.8;
      whole.visible = full > 0.02;
      whole.position.y = lift;
      whole.rotation.z = roll;
      whole.scale.set(full * (1 + wide), full * (1 + tall), full * (1 + wide));
      bendTo(bones, now, motion, { top: body, step });
      actor.bob = (now.move?.[1] ?? 0) * size;
      effects.daze(starsOf(b), peak + lift, motion.clock);
      effects.step(dt, { x: b.at.x, y: b.y, z: b.at.z, heading: b.heading, size });
      throwBall(ball, b.shot, b, size);
    },
  };
  return actor;
}
