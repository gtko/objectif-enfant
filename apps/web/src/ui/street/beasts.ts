/** Les monstres à l'écran : tout bouge par le code, sans squelette. */
import { Group, type Object3D } from "three/webgpu";
import type { Matter } from "./matter";
import type { Beast } from "./hunt";
import { castProp } from "./props";

export interface BeastActor { root: Group; show(beast: Beast, dt: number): void }
/** Une secousse courte quand la bête prend un coup. */
const shake = (sore: number): number => (sore < 0.3 ? Math.sin(sore * 60) * (0.3 - sore) * 0.5 : 0);
/** La bête vaincue rapetisse puis disparaît. */
const fade = (b: Beast): number => (b.mode === "gone" ? Math.max(0, 1 - b.t * 2.2) : 1);

function castSlime(beasts: Group, matter: Matter): BeastActor {
  const root = new Group(), body = castProp(beasts, "slime", matter).add(castProp(beasts, "slime-face", matter));
  root.add(body);
  let clock = 0;
  return {
    root,
    show: (b, dt) => {
      clock += dt;
      const ready = b.mode === "roam" ? Math.max(0, b.t - 0.55) * 0.9 : 0, squash = (b.mode === "hop" ? 1.16 : 1 - ready + Math.sin(clock * 4) * 0.04) - Math.max(0, 0.25 - b.sore) * 1.4, k = 1.25 * fade(b);
      root.position.set(b.at.x + shake(b.sore), b.y, b.at.z);
      root.rotation.y = b.heading;
      body.scale.set(k / Math.sqrt(squash), k * squash, k / Math.sqrt(squash));
      root.visible = k > 0.02;
    },
  };
}

const LEGS = ["fl", "fr", "bl", "br"] as const;
/** Pose des pattes, de la tête et du corps selon ce que fait le sanglier. */
interface Pose { trot: number; swing: number; nod: number; lean: number; tremble: number }
function poseOf(b: Beast): Pose {
  if (b.mode === "rush") return { trot: 19, swing: 0.75, nod: 0.38, lean: 0.06, tremble: 0 };
  if (b.mode === "aim") return { trot: 0, swing: 0, nod: 0.42 + Math.sin(b.t * 9) * 0.05, lean: 0.1, tremble: 0.012 };
  if (b.mode === "daze") return { trot: 0, swing: 0, nod: 0.16 + Math.sin(b.t * 5) * 0.16, lean: -0.05, tremble: 0 };
  return { trot: 6, swing: 0.32, nod: 0.05, lean: 0, tremble: 0 };
}
function castBoar(beasts: Group, matter: Matter): BeastActor {
  const root = new Group(), whole = new Group(), body = castProp(beasts, "boar-body", matter), pivots: Object3D[] = [];
  /** Range une pièce autour de son articulation. */
  const hinge = (name: string, y: number, z: number): Group => {
    const joint = new Group(), part = castProp(beasts, name, matter);
    joint.position.set(0, y, z);
    part.position.set(0, -y, -z);
    whole.add(joint.add(part));
    return joint;
  };
  whole.add(body);
  const head = hinge("boar-head", 0.86, 0.42);
  LEGS.forEach((leg) => pivots.push(hinge(`boar-${leg}`, 0.58, leg.startsWith("f") ? 0.3 : -0.42)));
  root.add(whole);
  let stride = 0;
  return {
    root,
    show: (b, dt) => {
      const pose = poseOf(b), k = 1.12 * fade(b);
      stride += dt * pose.trot;
      root.position.set(b.at.x + shake(b.sore) + Math.sin(b.t * 70) * pose.tremble, 0, b.at.z);
      root.rotation.y = b.heading;
      root.scale.setScalar(k);
      root.visible = k > 0.02;
      whole.rotation.x = pose.lean;
      whole.position.y = Math.abs(Math.sin(stride)) * pose.swing * 0.1;
      head.rotation.x = pose.nod;
      head.rotation.y = b.mode === "daze" ? Math.sin(b.t * 7) * 0.3 : 0;
      pivots.forEach((leg, i) => { leg.rotation.x = Math.sin(stride + (i === 0 || i === 3 ? 0 : Math.PI)) * pose.swing; });
      // Il gratte le sol d'une patte avant de charger.
      if (b.mode === "aim" && pivots[0]) pivots[0].rotation.x = Math.max(0, Math.sin(b.t * 11)) * -0.7;
    },
  };
}
export const castBeast = (kind: Beast["kind"], beasts: Group, matter: Matter): BeastActor => (kind === "slime" ? castSlime : castBoar)(beasts, matter);
