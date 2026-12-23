/** La monture : dehors, elle porte le héros au galop ; dès qu'on se bat, il saute à terre. */
import { Group, type Scene } from "three/webgpu";
import { type BeastActor, castBestiary } from "../bestiaire/cast";
import type { Beast } from "../bestiaire/rules";
import { bossOf } from "../bestiaire/species";
import type { Runner } from "../hero";
import type { Matter } from "../matter";
import type { Save } from "../quest";

/** Hauteur de la selle. */
const SADDLE = 0.8;
export interface Riding { wild: boolean; fighting: boolean; busy: boolean }
/** On ne monte que dehors, sans combat ni conversation. */
export const rides = (save: Save, { wild, fighting, busy }: Riding): boolean => save.worn.mount !== undefined && wild && !fighting && !busy;
/** Une bête comme les autres, posée sous le héros. */
export const steedOf = ({ at, y, heading, speed }: Runner): Beast => ({ id: "bouquetin", at, home: at, y, heading, hp: 1, mode: speed > 5 ? "flee" : speed > 0.4 ? "chase" : "daze", t: 0, sore: 9, seed: 2, shot: null });

export interface Mount { /** Affiche la monture sous le héros ; rend la hauteur où il s'assoit, ou 0 à pied. */ carry(name: string | null, runner: Runner, dt: number): number }
export function openMount(scene: Scene, models: Group, matter: Matter): Mount {
  const root = new Group(), made = new Map<string, BeastActor>();
  let up = 0;
  scene.add(root);
  const actorOf = (name: string): BeastActor => {
    const known = made.get(name), actor = known ?? castBestiary(bossOf(name)?.kind ?? "bouquetin", models, matter, name);
    if (!known) { made.set(name, actor); root.add(actor.root); }
    return actor;
  };
  return {
    carry: (name, runner, dt) => {
      for (const [id, actor] of made) actor.root.visible = id === name;
      up = name ? Math.min(1, up + dt * 5) : 0;
      if (!name) return 0;
      const steed = actorOf(name);
      steed.show(steedOf(runner), dt);
      return (SADDLE + steed.bob) * up;
    },
  };
}
