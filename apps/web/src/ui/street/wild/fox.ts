/** Roussette la renarde : elle court devant pour montrer le chemin, ou suit le héros comme un petit chien. */
import type { Group, Scene } from "three/webgpu";
import { castBestiary } from "../bestiaire/cast";
import type { Beast } from "../bestiaire/rules";
import type { Spot } from "../ground";
import type { Matter } from "../matter";
import { awayFrom } from "../tale/places";

/** Avance qu'elle prend, distance où elle attend, distance où elle réapparaît tout près. */
const AHEAD = 6, WAIT = 13, LOST = 34, SPEED = 8.5;
const toward = (from: Spot, to: Spot, far: number): Spot => { const long = Math.max(0.01, awayFrom(from, to)); return { x: from.x + ((to.x - from.x) / long) * far, z: from.z + ((to.z - from.z) / long) * far }; };
/** Où elle voudrait être : devant, vers le but ; sinon juste à côté du héros. */
export function wishOf(hero: Spot, fox: Spot, goal: Spot | null): Spot {
  if (goal) return awayFrom(hero, fox) > WAIT ? fox : toward(hero, goal, Math.min(AHEAD, awayFrom(hero, goal)));
  return awayFrom(hero, fox) < 2.4 ? fox : toward(hero, fox, 1.7);
}
export function trot(hero: Spot, fox: Spot, goal: Spot | null, dt: number): { at: Spot; speed: number } {
  if (awayFrom(hero, fox) > LOST) return { at: { x: hero.x + 1.6, z: hero.z + 1.2 }, speed: 0 };
  const wish = wishOf(hero, fox, goal), left = awayFrom(fox, wish);
  if (left < 0.25) return { at: fox, speed: 0 };
  const speed = Math.min(SPEED, left * 3);
  return { at: toward(fox, wish, Math.min(left, speed * dt)), speed };
}
/** Écarts essayés, en radians, quand une maison ou un arbre barre la route. */
const TURNS = [0, 0.5, 1, 1.5, 2] as const;
/** Contourne l'obstacle en gardant le même côté ; sans passage, elle attend. */
export function skirt(from: Spot, to: Spot, side: number, free: (p: Spot) => boolean): { at: Spot; side: number } {
  const long = awayFrom(from, to), ahead = Math.atan2(to.x - from.x, to.z - from.z);
  for (const way of [side, -side]) for (const turn of TURNS) {
    const angle = ahead + turn * way, at = { x: from.x + Math.sin(angle) * long, z: from.z + Math.cos(angle) * long };
    if (free({ x: from.x + Math.sin(angle) * (long + 0.5), z: from.z + Math.cos(angle) * (long + 0.5) }) && free(at)) return { at, side: way };
  }
  return { at: from, side };
}

export interface Fox { /** `goal` : elle guide ; `null` : elle suit. `shown` : elle est là. */ step(hero: Spot, goal: Spot | null, show: { shown: boolean; dt: number }): void }
export function openFox(scene: Scene, models: Group, matter: Matter, ground: { floor(p: Spot): number; free(p: Spot): boolean }): Fox {
  const actor = castBestiary("renard", models, matter);
  let at: Spot = { x: 0, z: 0 }, heading = 0, side = 1;
  actor.root.visible = false;
  scene.add(actor.root);
  return {
    step: (hero, goal, { shown, dt }) => {
      if (!shown) { actor.root.visible = false; return; }
      const wish = trot(hero, at, goal, dt), round = wish.speed ? skirt(at, wish.at, side, ground.free) : { at: wish.at, side }, next = { at: round.at, speed: wish.speed }, runs = next.speed > 0.6 && awayFrom(at, next.at) > 0.001, look = runs ? next.at : hero;
      const want = awayFrom(look, at) > 0.001 ? Math.atan2(look.x - at.x, look.z - at.z) : heading;
      // Elle tourne en douceur, par le côté le plus court.
      heading += Math.atan2(Math.sin(want - heading), Math.cos(want - heading)) * Math.min(1, dt * 9);
      at = next.at;
      side = round.side;
      const beast: Beast = { id: "renard", at, home: at, y: 0, heading, hp: 1, mode: runs ? "flee" : "roam", t: 2, sore: 9, seed: 5, shot: null };
      actor.show(beast, dt);
      actor.root.position.y += ground.floor(at);
    },
  };
}
