/** Petits monstres de la vallée : ils se promènent, approchent le héros en sautillant, et s'évaporent quand on les touche. */
import type { Ground } from "./walk";
import { pushOut } from "./walk";

export type FoeMove = "idle" | "hurt" | "fall" | "enter";
export interface Foe {
  readonly homeX: number; readonly homeZ: number;
  x: number; z: number; heading: number; goalX: number; goalZ: number;
  move: FoeMove; t: number; hp: number; wait: number;
}
export const FOE_HP = 2;
/** Temps avant qu'un monstre parti revienne. */
export const REST = 14;
const SEE = 6, NEAR = 1.3, ROAM = 3.2, PACE = 1.5;
const LASTS: Readonly<Record<FoeMove, number>> = { idle: Infinity, hurt: 0.28, fall: 0.8, enter: 0.6 };

export const newFoe = ({ x, z }: { x: number; z: number }): Foe => ({ homeX: x, homeZ: z, x, z, heading: 0, goalX: x, goalZ: z, move: "enter", t: 0, hp: FOE_HP, wait: 0 });
export const awake = (f: Foe): boolean => f.hp > 0;

function choose(f: Foe, hero: { x: number; z: number }, roll: () => number): void {
  if (Math.hypot(hero.x - f.x, hero.z - f.z) < SEE) { f.goalX = hero.x; f.goalZ = hero.z; return; }
  f.wait -= 1;
  if (f.wait > 0) return;
  f.wait = 90 + roll() * 120;
  f.goalX = f.homeX + (roll() - 0.5) * 2 * ROAM;
  f.goalZ = f.homeZ + (roll() - 0.5) * 2 * ROAM;
}

export function stepFoe(f: Foe, hero: { x: number; z: number }, dt: number, { ground, roll }: { ground: Ground; roll: () => number }): void {
  f.t += dt;
  if (f.hp <= 0) {
    if (f.t < REST) return;
    Object.assign(f, newFoe({ x: f.homeX, z: f.homeZ }), { homeX: f.homeX });
    return;
  }
  if (f.t >= LASTS[f.move]) { f.move = "idle"; f.t = 0; }
  if (f.move !== "idle") return;
  choose(f, hero, roll);
  const dx = f.goalX - f.x, dz = f.goalZ - f.z, far = Math.hypot(dx, dz);
  if (far > 0.2) f.heading = Math.atan2(dx, dz);
  // Il ne s'éloigne jamais trop de son coin.
  if (far < NEAR || Math.hypot(f.x - f.homeX, f.z - f.homeZ) > SEE + 1) { if (far >= NEAR) { f.goalX = f.homeX; f.goalZ = f.homeZ; slide(f, dt, ground); } return; }
  slide(f, dt, ground);
}

function slide(f: Foe, dt: number, ground: Ground): void {
  const dx = f.goalX - f.x, dz = f.goalZ - f.z, far = Math.hypot(dx, dz) || 1;
  place(f, f.x + (dx / far) * PACE * dt, f.z + (dz / far) * PACE * dt, ground);
}
function place(f: Foe, x: number, z: number, ground: Ground): void {
  const p = pushOut(ground.solids, x, z);
  if (ground.floor(p.x, p.z) < ground.deep + 0.5) return;
  f.x = p.x;
  f.z = p.z;
}

/** Coup d'épée : rend les monstres touchés, en portée et devant le héros. */
export function strike(foes: readonly Foe[], hero: { x: number; z: number; heading: number }, ground: Ground): Foe[] {
  return foes.filter((f) => {
    const dx = f.x - hero.x, dz = f.z - hero.z, d = Math.hypot(dx, dz);
    if (!awake(f) || d > 2.1 || (d > 0.7 && (dx * Math.sin(hero.heading) + dz * Math.cos(hero.heading)) / d < 0.15)) return false;
    f.hp -= 1;
    f.t = 0;
    f.move = f.hp > 0 ? "hurt" : "fall";
    place(f, f.x + (dx / (d || 1)) * 0.8, f.z + (dz / (d || 1)) * 0.8, ground);
    return true;
  });
}
