/** Le squelette d'une bête à l'écran : il reçoit une pose, plie les os et pose chaque pied au sol. */
import { Euler, Matrix4, type Object3D, Quaternion, Sphere, type SkinnedMesh, Vector3 } from "three/webgpu";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { type Foot, footOf, type Paw, type Step } from "./gait";
import { clamp, type Motion } from "./motion";
import type { Build } from "./pose";
import type { Sheet } from "./sheet";

interface Joint { node: Object3D; /** Place au repos, par rapport à son parent, puis dans le modèle. */ rest: Vector3; at: Vector3 }
interface Leg { paw: Paw; hip: Joint; knee: Joint; foot: Joint; /** Sens où plie le genou. */ hinge: Vector3 }
export interface Skeleton { joints: ReadonlyMap<string, Joint>; legs: readonly Leg[]; build: Build }

/** Copie un modèle ; ses matières partagent un seul squelette, envoyé une seule fois à la carte graphique. */
export function copyOf(model: Object3D): Object3D {
  const made = clone(model);
  let first: SkinnedMesh | undefined;
  made.traverse((o) => {
    if (!("isSkinnedMesh" in o)) return;
    const mesh = o as SkinnedMesh;
    if (first) { mesh.skeleton.dispose(); mesh.bind(first.skeleton, mesh.bindMatrix); } else first = mesh;
  });
  return made;
}
/** Une sphère assez large pour toutes les poses, pour ne pas la recalculer point par point. */
function bound(body: Object3D, joints: ReadonlyMap<string, Joint>): void {
  const top = Math.max(0.5, ...[...joints.values()].map(({ at }) => at.length())), around = new Sphere(new Vector3(0, top * 0.5, 0), top * 1.5 + 0.5);
  body.traverse((o) => { if ("isSkinnedMesh" in o) (o as SkinnedMesh).boundingSphere = around; });
}
export function skeletonOf(body: Object3D, model: string): Skeleton {
  const joints = new Map<string, Joint>(), legs: Leg[] = [];
  const visit = (node: Object3D, from: Vector3): void => {
    const at = from.clone().add(node.position);
    if (node.name.startsWith(`${model}-`) && !("isMesh" in node) && !node.name.endsWith("-m")) joints.set(node.name.slice(model.length + 1), { node, rest: node.position.clone(), at });
    for (const child of node.children) visit(child, at);
  };
  for (const child of body.children) visit(child, new Vector3());
  for (const [name, hip] of joints) {
    const knee = joints.get(`${name}2`), foot = joints.get(`${name}3`);
    if (!name.startsWith("leg-") || !knee || !foot) continue;
    const hinge = new Vector3().crossVectors(knee.rest.clone().add(foot.rest), knee.rest);
    legs.push({ paw: { name: name.slice(4), x: foot.at.x, z: foot.at.z }, hip, knee, foot, hinge: hinge.length() > 1e-4 ? hinge.normalize() : new Vector3(-1, 0, 0) });
  }
  const hip = legs.length ? legs.reduce((sum, leg) => sum + leg.hip.at.y, 0) / legs.length : (joints.get("body")?.at.y ?? 0.4), girth = legs.length ? Math.max(...legs.map((leg) => Math.abs(leg.hip.at.x))) + 0.1 : 0.25;
  bound(body, joints);
  return { joints, legs, build: { hip, girth, model } };
}

/** De quoi calculer sans rien créer à chaque image. */
const euler = new Euler(), parent = new Matrix4(), back = new Matrix4(), goal = new Vector3(), aim = new Vector3(), straight = new Vector3(), shin = new Vector3(), swing = new Quaternion(), bend = new Quaternion(), hold = new Quaternion(), level = new Quaternion();
const UNDER = new Vector3(1, 0, 0);
/** Matrice du parent d'une patte, dans le repère du modèle. */
function frameOf(node: Object3D, top: Object3D, out: Matrix4): Matrix4 {
  out.identity();
  for (let o: Object3D | null = node; o && o !== top; o = o.parent) { o.updateMatrix(); out.premultiply(o.matrix); }
  return out;
}
/** Plie la hanche et le genou pour que le pied arrive exactement où il doit ; trop loin, la patte s'étire un peu. */
function reach({ hip, knee, foot, hinge, paw }: Leg, top: Object3D, off: Foot, planted: number): void {
  if (!hip.node.parent) return;
  frameOf(hip.node.parent, top, parent);
  aim.copy(goal.set(foot.at.x + off.x, foot.at.y + off.y, foot.at.z + off.z)).applyMatrix4(back.copy(parent).invert()).sub(hip.rest);
  straight.copy(knee.rest).add(foot.rest);
  const upper = knee.rest.length(), lower = foot.rest.length(), long = straight.length(), far = clamp(aim.length(), Math.abs(upper - lower) * 1.02 + 1e-4, (upper + lower) * 0.998);
  const spread = (d: number): number => Math.acos(clamp((upper * upper + d * d - lower * lower) / (2 * upper * d), -1, 1));
  swing.setFromUnitVectors(straight.divideScalar(long), shin.copy(aim).normalize());
  bend.setFromAxisAngle(hinge, spread(far) - spread(long));
  hip.node.quaternion.copy(swing).multiply(bend);
  // Le tibia part du genou et vise le pied.
  shin.copy(aim).applyQuaternion(hold.copy(hip.node.quaternion).invert()).sub(knee.rest);
  const need = shin.length();
  knee.node.quaternion.setFromUnitVectors(straight.copy(foot.rest).normalize(), shin.divideScalar(need));
  foot.node.position.copy(foot.rest).multiplyScalar(need / lower);
  // Le pied reste à plat, sauf quand il pousse ou se pose.
  level.setFromRotationMatrix(parent).multiply(hip.node.quaternion).multiply(knee.node.quaternion).invert();
  foot.node.quaternion.copy(hold.identity().slerp(level, planted)).multiply(bend.setFromAxisAngle(UNDER, paw.name.length > 1 && /\d/.test(paw.name) ? 0 : off.tip));
}

/** Ce qui traîne : retard, force, et sens (derrière, au-dessus ou en dessous du corps). */
const SOFT: readonly (readonly [bone: RegExp, slack: number, force: number, hangs: "behind" | "above" | "below"])[] = [
  [/^tail$/, 0, 0.7, "behind"], [/^tail2$/, 1, 0.9, "behind"], [/^tail[345]$/, 2, 1, "behind"], [/^(ear|stalk)-[lr]$/, 0, 1.1, "above"], [/^ear-[lr]2$/, 1, 1.2, "above"],
  [/^plume2?$/, 1, 1.4, "above"], [/^band$/, 2, 1.8, "behind"], [/^(cuff\d?|beard|hem|dangle-.*)$/, 1, 1.5, "below"], [/^jaw$/, 0, 0.25, "below"], [/^head$/, 0, 0.22, "above"], [/^wing-[lr]$/, 0, 0.3, "above"],
];
function trail(joints: Skeleton["joints"], { lags }: Motion): void {
  for (const [name, { node }] of joints) {
    const soft = SOFT.find(([bone]) => bone.test(name)), lag = soft && lags[soft[1]];
    if (!soft || !lag) continue;
    const [, , force, hangs] = soft, dip = lag.dip.at, surge = lag.surge.at;
    node.rotateX(force * (hangs === "behind" ? dip : hangs === "above" ? -surge + dip * 0.4 : surge));
    node.rotateY(force * lag.yaw.at);
  }
}
/** Applique la pose. `top` est le repère où les pieds ne bougent pas. */
export function bendTo({ joints, legs, build: { hip } }: Skeleton, sheet: Sheet, m: Motion, { top, step }: { top: Object3D; step: Step }): void {
  const [mx, my, mz] = sheet.move ?? [0, 0, 0], [lids, mouth] = sheet.face ?? [0, 0, 0];
  for (const [name, { node, rest }] of joints) {
    const turn = sheet[name];
    if (turn) node.quaternion.setFromEuler(euler.set(turn[0], turn[1], turn[2], "YXZ")); else node.quaternion.identity();
    if (name === "body") node.position.set(rest.x + mx, rest.y + my, rest.z + mz);
    else if (name.startsWith("eye-")) node.scale.y = 1 - clamp(lids) * 0.88;
    else if (name === "mouth") node.scale.set(1 + clamp(mouth, 0, 1.5) * 0.12, 1 + clamp(mouth, 0, 1.5) * 0.75, 1);
  }
  trail(joints, m);
  for (const leg of legs) {
    const foot = footOf(step, leg.paw, { phase: m.phase, speed: m.speed, spin: m.spin, hip }), more = sheet[`paw-${leg.paw.name}`];
    if (more) { foot.x += more[0]; foot.y += more[1]; foot.z += more[2]; }
    reach(leg, top, foot, more && more[1] > 0.2 * hip ? 0.4 : 1);
  }
}
