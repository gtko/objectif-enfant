/** La vie du royaume autour du héros : passants, oiseaux, papillons et compagnie. Rien n'est fabriqué tant que l'on n'en est pas proche. */
import { Group, type Scene } from "three/webgpu";
import { type Actor, castActor } from "../actor";
import type { Assets } from "../assets";
import { floorAt, isClear, type Spot, type Town } from "../ground";
import type { Matter } from "../matter";
import type { Land } from "../region/land";
import { biomeAt } from "../region/land";
import { openBirds, PECKERS, SOARERS } from "./birds";
import { castSwarm, type Mite, miteOf, type Swarm } from "./mites";
import { type Passer, setOut, type Stroll, townsfolk, travellers, wander } from "./passers";
import { castWings } from "./wings";

export interface Life { /** `night` : il fait nuit ici. Rend vrai quand des oiseaux s'envolent. */ step(hero: Spot & { y: number }, night: boolean, dt: number): boolean }
/** Un passant existe à moins de COME, et disparaît au-delà de LEAVE. */
const COME = 62, LEAVE = 78, MOST = 9;
interface Living { passer: Passer; stroll: Stroll; actor: Actor; here: number }

/** Les passants proches, fabriqués un par un pour ne jamais retenir une image. */
function castPassers(root: Group, town: Town, all: readonly Passer[], { assets, matter, luck }: { assets: Pick<Assets, "people" | "moves">; matter: Matter; luck(): number }): (hero: Spot, dt: number) => void {
  const living = new Map<string, Living>();
  let look = 0;
  const closest = (p: Passer, hero: Spot): number => Math.min(...p.path.map((s) => Math.hypot(s.x - hero.x, s.z - hero.z)));
  const arrive = (hero: Spot): void => {
    if (living.size >= MOST) return;
    const passer = all.find((p) => !living.has(p.key) && closest(p, hero) < COME);
    if (!passer) return;
    const stroll = setOut(passer, luck());
    if (Math.hypot(stroll.at.x - hero.x, stroll.at.z - hero.z) > LEAVE) return;
    const actor = castActor(assets.people[passer.body], assets.moves[passer.body], matter, passer);
    root.add(actor.root);
    living.set(passer.key, { passer, stroll, actor, here: 0 });
  };
  return (hero, dt) => {
    look -= dt;
    if (look <= 0) { look = 0.35; arrive(hero); }
    for (const [key, one] of living) {
      const { stroll, moving, met } = wander(one.passer, one.stroll, hero, dt), away = Math.hypot(stroll.at.x - hero.x, stroll.at.z - hero.z);
      one.stroll = stroll;
      if (away > LEAVE) { one.actor.root.removeFromParent(); living.delete(key); continue; }
      one.here = Math.min(1, one.here + dt * 1.5);
      one.actor.root.scale.setScalar(Math.max(0.05, one.here));
      one.actor.play(moving ? "Walk_Loop" : met ? "Idle_Talking_Loop" : "Idle_Loop", moving ? one.passer.pace * (one.passer.size < 0.8 ? 1.35 : 1.05) : 1);
      one.actor.place(stroll.at.x, floorAt(town, stroll.at), stroll.at.z, stroll.heading);
      one.actor.gaze(hero);
      one.actor.update(dt);
    }
  };
}
/** L'air de chaque pays ; on passe de l'un à l'autre en fondu. */
function castAir(root: Group): (hero: Spot & { y: number }, night: boolean, dt: number) => void {
  const swarms = new Map<Mite, { swarm: Swarm; share: number }>();
  return (hero, night, dt) => {
    const want = miteOf(biomeAt(hero), night);
    if (!swarms.has(want)) { const swarm = castSwarm(want); swarms.set(want, { swarm, share: 0 }); root.add(swarm.root); }
    for (const [kind, one] of swarms) { one.share += Math.max(-dt * 0.4, Math.min(dt * 0.4, Number(kind === want) - one.share)); one.swarm.show(one.share, hero.y); }
  };
}

export function openLife(scene: Scene, { town, land, assets, matter, luck = Math.random }: { town: Town; land: Pick<Land, "paths">; assets: Pick<Assets, "people" | "moves">; matter: Matter; luck?: () => number }): Life {
  const root = new Group(), birds = openBirds({ floor: (p) => floorAt(town, p), free: (p) => isClear(town, p), luck }), wings = castWings(PECKERS + SOARERS), passers = castPassers(root, town, [...townsfolk(town), ...travellers(town, land)], { assets, matter, luck }), air = castAir(root);
  root.add(wings.root);
  scene.add(root);
  return {
    step: (hero, night, dt) => {
      passers(hero, dt);
      air(hero, night, dt);
      const { birds: flock, gone } = birds.step(hero, !night, dt);
      wings.show(flock);
      return gone;
    },
  };
}
