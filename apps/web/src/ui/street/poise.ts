/** La tenue d'un personnage, par-dessus ses mouvements : la tête suit ce qui l'intéresse, le corps penche dans les virages et en prenant de l'élan. */
import { type Object3D, Quaternion, Vector3 } from "three/webgpu";
import type { Spot } from "./ground";

/** Au-delà de FAR, on ne regarde plus ; au-delà de BACK (en radians), ce serait derrière soi ; TWIST : le plus loin que le cou tourne. */
const FAR = 7, BACK = 2, TWIST = 1.1;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const within = (v: number, most: number): number => Math.max(-most, Math.min(most, v));

/** De combien tourner la tête, vers la gauche ou la droite, pour regarder `to`. */
export function gazeOf(at: Spot, heading: number, to: Spot | null): number {
  if (!to) return 0;
  const dx = to.x - at.x, dz = to.z - at.z, far = Math.hypot(dx, dz), side = wrap(Math.atan2(dx, dz) - heading);
  return far < 0.2 || far > FAR || Math.abs(side) > BACK ? 0 : within(side, TWIST);
}
/** Quand rien ne l'intéresse, chacun jette un coup d'œil à droite, puis à gauche, à son propre rythme. */
export function glance(clock: number, luck: number): number {
  const wave = Math.sin(clock * 0.45 + luck * 40) + Math.sin(clock * 0.31 + luck * 17);
  return Math.abs(wave) < 0.9 ? 0 : Math.sign(wave) * (Math.abs(wave) - 0.9) * 0.55;
}
export interface Tilt { /** Vers le côté. */ roll: number; /** Vers l'avant. */ pitch: number }
/** `turn` : vitesse de rotation ; `push` : accélération. Les enfants penchent dans le virage, comme à vélo, mais à peine. */
export const tiltOf = ({ speed, turn, push }: { speed: number; turn: number; push: number }): Tilt => ({ roll: within(-turn * speed * 0.011, 0.15), pitch: within(push * 0.007, 0.07) });

const UP = new Vector3(0, 1, 0), axis = new Vector3(), above = new Quaternion(), twist = new Quaternion();
interface Joint { bone: Object3D; share: number; clean: Quaternion }
export interface Poise {
  /** Remet la tête telle que le mouvement l'avait laissée : sinon les rotations s'ajouteraient. */
  release(): void;
  /** Tourne la tête vers `side`, en douceur. */
  apply(side: number, dt: number): void;
}
export function castPoise(body: Object3D): Poise {
  const joints = ([["neck_01", 0.4], ["Head", 0.6]] as const).flatMap(([name, share]): Joint[] => { const bone = body.getObjectByName(name); return bone ? [{ bone, share, clean: bone.quaternion.clone() }] : []; });
  let now = 0;
  return {
    release: () => { for (const { bone, clean } of joints) bone.quaternion.copy(clean); },
    apply: (side, dt) => {
      now += (side - now) * (1 - Math.exp(-dt * 5));
      for (const { bone, share, clean } of joints) {
        clean.copy(bone.quaternion);
        if (Math.abs(now) < 0.004 || !bone.parent) continue;
        axis.copy(UP).applyQuaternion(bone.parent.getWorldQuaternion(above).invert());
        bone.quaternion.premultiply(twist.setFromAxisAngle(axis, now * share));
      }
    },
  };
}
