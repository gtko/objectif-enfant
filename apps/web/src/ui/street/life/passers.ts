/** Les passants : villageois qui se promènent dans chaque ville, voyageurs sur les routes. Ils n'ont pas de mission. Aucun rendu ici. */
import type { Who } from "../assets";
import { facing } from "../crowd";
import { isClear, type Spot, type Town } from "../ground";
import { TOWNS } from "../region/atlas";
import { type Land, townAt } from "../region/land";

export interface Passer { key: string; body: Who; size: number; head: number; cloth: number; hair: number; pace: number; /** Chemin fait dans un sens, puis dans l'autre. */ path: readonly Spot[] }
/** Où il en est : rang du prochain repère et sens de la marche. */
export interface Stroll { at: Spot; heading: number; next: number; way: 1 | -1; /** Secondes de pause. */ rest: number }

const BODIES: readonly Who[] = ["walker", "seller", "smith", "baker"], CLOTHS = [0xd8455a, 0x4a8ae0, 0xf2b43a, 0x5fae5a, 0x9a78d8, 0xf0803a, 0x3f8f8a, 0xf08ab0, 0xe8d8b8, 0x6fd0c0], HAIRS = [0x2a1c16, 0x4a2c1a, 0x8a5228, 0xc8521c, 0xe8b850, 0xe8e4e0];
const of = <T,>(list: readonly T[], n: number): T => list[n % list.length] as T;
/** Un visage différent pour chacun ; un sur quatre est un enfant, plus petit et plus vif. */
function guise(n: number): Omit<Passer, "key" | "path"> {
  const child = n % 4 === 3, size = child ? 0.62 + (n % 3) * 0.03 : 0.93 + (n % 5) * 0.035;
  return { body: of(BODIES, n * 7 + (n >> 2)), size, head: child ? 1.28 : 1.14, cloth: of(CLOTHS, n * 3 + 1), hair: of(HAIRS, n * 5 + (n >> 1)), pace: child ? 1.5 : 0.9 + (n % 4) * 0.1 };
}
/** Un tour de ville entre la place et les maisons ; on ne garde que la plus longue suite de repères libres. */
function round(town: Town, middle: Spot, r: number): Spot[] {
  const count = 28, ring = Array.from({ length: count * 2 }, (_, i) => ({ x: middle.x + Math.sin((i / count) * Math.PI * 2) * r, z: middle.z + Math.cos((i / count) * Math.PI * 2) * r }));
  let best: Spot[] = [], run: Spot[] = [];
  for (const p of ring) { run = isClear(town, p) ? [...run, p] : []; if (run.length > best.length && run.length <= count) best = run; }
  return best;
}
const RINGS = [8, 10.5, 13] as const;
export function townsfolk(town: Town): Passer[] {
  return TOWNS.slice(1).flatMap((site, t) => RINGS.map((r, i) => ({ ...guise(t * 3 + i), key: `${site.id}-${i}`, path: round(town, site.at, r) }))).filter((p) => p.path.length > 4);
}
/** Deux voyageurs par route, chacun sur son bord ; ils s'arrêtent aux portes des villes. */
export function travellers(town: Town, land: Pick<Land, "paths">): Passer[] {
  return land.paths.flatMap((path, n) => [0, 1].map((side) => {
    const edge = path.map((p, i) => { const a = path[i - 1] ?? p, b = path[i + 1] ?? p, long = Math.hypot(b.x - a.x, b.z - a.z) || 1, off = side ? 0.9 : -0.9; return { x: p.x + ((b.z - a.z) / long) * off, z: p.z - ((b.x - a.x) / long) * off }; }).filter((p, i) => i % 2 === 0 && townAt(p, 2) < 0 && isClear(town, p));
    const half = Math.ceil(edge.length / 2);
    return { ...guise(40 + n * 2 + side), key: `route-${n}-${side}`, path: side ? edge.slice(half) : edge.slice(0, half) };
  })).filter((p) => p.path.length > 4);
}

const turnTo = (from: number, to: number, t: number): number => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * t;
/** Départ au milieu du chemin : la ville n'a pas l'air de se réveiller à l'arrivée du héros. */
export function setOut({ path }: Passer, luck: number): Stroll {
  const next = Math.min(path.length - 2, Math.floor(luck * (path.length - 1))), at = path[next] as Spot;
  return { at, heading: facing(at, path[next + 1] as Spot), next: next + 1, way: 1, rest: 0 };
}
/** À cette distance, il s'arrête et regarde le héros. */
const MEET = 2.3;
export function wander(p: Passer, s: Stroll, hero: Spot, dt: number): { stroll: Stroll; moving: boolean; met: boolean } {
  if (Math.hypot(hero.x - s.at.x, hero.z - s.at.z) < MEET) return { stroll: { ...s, heading: turnTo(s.heading, facing(s.at, hero), Math.min(1, dt * 6)) }, moving: false, met: true };
  if (s.rest > 0) return { stroll: { ...s, rest: s.rest - dt }, moving: false, met: false };
  const goal = p.path[s.next];
  // Au bout du chemin : une petite pause, puis demi-tour.
  if (!goal) return { stroll: { ...s, way: s.way === 1 ? -1 : 1, next: s.next - s.way * 2, rest: 4 }, moving: false, met: false };
  const heading = turnTo(s.heading, facing(s.at, goal), Math.min(1, dt * 4)), step = p.pace * dt, near = Math.hypot(goal.x - s.at.x, goal.z - s.at.z) < 0.7;
  return { stroll: { ...s, heading, at: { x: s.at.x + Math.sin(heading) * step, z: s.at.z + Math.cos(heading) * step }, next: near ? s.next + s.way : s.next }, moving: true, met: false };
}
