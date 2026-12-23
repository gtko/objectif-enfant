/** Les habitants à l'écran : corps, chapeau, bouche qui bouge, promenade. */
import type { Group } from "three/webgpu";
import { type Actor, castActor } from "./actor";
import type { Assets } from "./assets";
import { choreOf } from "./chores";
import { type Folk, facing, folkOf, stroll, type Walk } from "./crowd";
import { wearHat } from "./gear";
import { floorAt, type Spot, type Town } from "./ground";
import { castKid } from "./kid/body";
import { FIRST_LOOK } from "./kid/look";
import type { Matter } from "./matter";
import type { Npc } from "./missions";
import { castMouth, type Mouth } from "./mouth";
import { lipsOf } from "./voice";

export interface Neighbour { folk: Folk; walk: Walk; actor: Actor; mouth: Mouth; /** De 0 (loin, pas dessiné) à 1 : il grandit en arrivant. */ here: number; /** Secondes passées à l'écran. */ clock: number }

/** Gontran le chasseur porte la tenue d'aventure et la capuche. */
function ranger(assets: Assets, matter: Matter, folk: Folk): Actor {
  const kid = castKid({ people: assets.people, moves: assets.moves, matter }, FIRST_LOOK, folk);
  kid.wear(FIRST_LOOK, folk.cloth);
  return kid;
}
export function settle(parent: Group, town: Town, assets: Assets, matter: Matter): Neighbour[] {
  return folkOf(town).map((folk) => {
    const actor = folk.body === "boy" ? ranger(assets, matter, folk) : castActor(assets.people[folk.body], assets.moves[folk.body], matter, folk), head = actor.root.getObjectByName("Head");
    actor.play(folk.move);
    actor.place(folk.at.x, floorAt(town, folk.at), folk.at.z, folk.heading);
    if (folk.hat) wearHat(head, assets.beasts, matter, { name: folk.hat, hooded: false });
    parent.add(actor.root);
    return { folk, actor, walk: { at: folk.at, heading: folk.heading, next: 0 }, mouth: castMouth(actor.root), here: 0, clock: 0 };
  });
}
/** Pendant une cinématique, ceux qui sont conviés se tiennent à leur place et regardent le milieu. */
export function gather(town: Town, folks: readonly Neighbour[], places: ReadonlyMap<string, Spot>, { middle, who, dt }: { middle: Spot; who: string | null; dt: number }): void {
  const heard = who === null ? undefined : places.get(who);
  for (const n of folks) {
    const at = places.get(n.folk.id), speaks = n.folk.id === who;
    if (!at) continue;
    n.actor.root.visible = true;
    n.actor.root.scale.setScalar(1);
    n.actor.play(speaks ? "Idle_Talking_Loop" : "Idle_Loop");
    n.actor.place(at.x, floorAt(town, at), at.z, facing(at, middle));
    n.actor.gaze(speaks ? middle : heard ?? null);
    n.actor.update(dt);
    n.mouth.move(lipsOf(n.folk.id), dt);
  }
}
/** Au-delà, un habitant n'est ni dessiné ni animé. */
const SEEN = 85;
/** Celui qui parle s'arrête, se tourne vers le héros et bouge les lèvres. */
export function liven(town: Town, folks: readonly Neighbour[], hero: Spot, talking: { who: Npc | null; dt: number; /** Celui qui a disparu. */ lost?: Npc | null }): void {
  const { who, dt, lost = null } = talking;
  for (const n of folks) {
    n.actor.root.visible = n.folk.id !== lost && Math.hypot(n.walk.at.x - hero.x, n.walk.at.z - hero.z) < SEEN;
    n.here = n.actor.root.visible ? Math.min(1, n.here + dt * 2) : 0;
    if (!n.actor.root.visible) continue;
    n.actor.root.scale.setScalar(Math.max(0.05, n.here));
    const speaks = n.folk.id === who, { walk, moving } = speaks ? { walk: { ...n.walk, heading: facing(n.walk.at, hero) }, moving: false } : stroll(n.folk, n.walk, hero, dt), pace = n.folk.pace ?? 1, runs = pace > 2;
    n.walk = walk;
    n.clock += dt;
    n.actor.gaze(hero);
    n.actor.play(moving ? (runs ? "Jog_Fwd_Loop" : "Walk_Loop") : speaks ? "Idle_Talking_Loop" : choreOf(n.folk, n.clock, Math.hypot(walk.at.x - hero.x, walk.at.z - hero.z) < 3), moving ? (runs ? 1 : pace) : 1);
    n.actor.place(walk.at.x, floorAt(town, walk.at), walk.at.z, walk.heading);
    n.actor.update(dt);
    n.mouth.move(lipsOf(n.folk.id), dt);
  }
}
