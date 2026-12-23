/** La chasse : gelées bondissantes, sanglier qui charge, cœurs du héros. Règles pures, sans affichage. */
import { type Box, pushOut, type Spot, type Town } from "./ground";
import type { Beast as Kind } from "./missions";

export const GLADE = { x: 300, z: 0, r: 15.5 } as const;
/** Entrée de la clairière, et sortie vers la ville. */
export const GATE: Spot = { x: 300, z: 13.8 };
const rock = (x: number, z: number, half: number, turn: number): Box => ({ x: GLADE.x + x, z, hw: half, hd: half, turn });
export const ROCKS: readonly Box[] = [rock(-7.5, -4, 1, 0.4), rock(8, 1.5, 1.15, 1.1), rock(4.5, -9, 0.9, 0.2), rock(-8.5, 6, 0.8, 0.7)];
export const gladeTown = (town: Town): Town => ({ ...town, boxes: ROCKS, round: GLADE });

export type Mode = "roam" | "hop" | "aim" | "rush" | "daze" | "gone";
export interface Beast { kind: Kind; at: Spot; y: number; heading: number; hp: number; mode: Mode; /** Temps passé dans cet état. */ t: number; /** Dernier coup reçu, pour l'affichage. */ sore: number }
export const HP: Readonly<Record<Kind, number>> = { slime: 3, boar: 10 };
const REST = 0.95, HOP = 0.62, AIM = 1.15, DAZE = 2.4, RUSH = 9, STEP = 2.9;

export const spawn = (kind: Kind, count: number): Beast[] => Array.from({ length: count }, (_, i) => {
  const turn = (i / count) * 2 * Math.PI + 2.6;
  return { kind, at: { x: GLADE.x + Math.sin(turn) * 5, z: Math.cos(turn) * 5 - 3 }, y: 0, heading: 0, hp: HP[kind], mode: "roam", t: i * 0.35, sore: 9 };
});

const between = (a: Spot, b: Spot): number => Math.hypot(b.x - a.x, b.z - a.z);
export const towards = (a: Spot, b: Spot): number => Math.atan2(b.x - a.x, b.z - a.z);
const turnTo = (from: number, to: number, t: number): number => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * Math.min(1, t);
/** Avance sans sortir de la clairière ni entrer dans un rocher ; dit si un obstacle a arrêté la bête. */
function advance(b: Beast, dist: number): { at: Spot; blocked: boolean } {
  const want = { x: b.at.x + Math.sin(b.heading) * dist, z: b.at.z + Math.cos(b.heading) * dist }, free = pushOut(ROCKS, want, 0.6), far = between(GLADE, free), edge = GLADE.r - 1.6;
  const at = far > edge ? { x: GLADE.x + ((free.x - GLADE.x) * edge) / far, z: (free.z * edge) / far } : free;
  return { at, blocked: between(at, want) > 0.01 };
}
const enter = (b: Beast, mode: Mode): Beast => ({ ...b, mode, t: 0 });

function stepSlime(b: Beast, hero: Spot, dt: number): Beast {
  if (b.mode === "hop") {
    const { at } = advance(b, STEP * dt), k = b.t / HOP;
    return k >= 1 ? { ...enter(b, "roam"), at, y: 0 } : { ...b, at, y: Math.sin(k * Math.PI) * 0.85 };
  }
  const heading = turnTo(b.heading, between(b.at, hero) < 11 ? towards(b.at, hero) : towards(b.at, GLADE), dt * 5);
  return b.t > REST ? enter({ ...b, heading, y: 0 }, "hop") : { ...b, heading, y: 0 };
}
function stepBoar(b: Beast, hero: Spot, dt: number): Beast {
  const heading = turnTo(b.heading, towards(b.at, hero), dt * 3);
  switch (b.mode) {
    case "aim": return b.t > AIM ? enter(b, "rush") : { ...b, heading: b.t < AIM * 0.75 ? heading : b.heading };
    case "rush": { const { at, blocked } = advance(b, RUSH * dt); return blocked || b.t > 1.5 ? enter({ ...b, at }, "daze") : { ...b, at }; }
    case "daze": return b.t > DAZE ? enter(b, "roam") : b;
    default: {
      const away = between(b.at, hero), near = away < 12 && b.t > 1.1;
      return near ? enter({ ...b, heading }, "aim") : { ...b, heading, at: away > 3 ? advance({ ...b, heading }, 1.3 * dt).at : b.at };
    }
  }
}
export function stepBeast(b: Beast, hero: Spot, dt: number): Beast {
  const older = { ...b, t: b.t + dt, sore: b.sore + dt };
  if (b.mode === "gone") return older;
  return b.kind === "slime" ? stepSlime(older, hero, dt) : stepBoar(older, hero, dt);
}

/** Le coup d'épée touche ce qui est devant, à portée. Le sanglier étourdi prend double dégât. */
export function strike(b: Beast, from: { at: Spot; heading: number }, power: number): Beast {
  const away = between(from.at, b.at), reach = b.kind === "boar" ? 2.7 : 2.2, off = Math.abs(Math.atan2(Math.sin(towards(from.at, b.at) - from.heading), Math.cos(towards(from.at, b.at) - from.heading)));
  if (b.mode === "gone" || away > reach || (off > 1.35 && away > 0.9)) return b;
  const hp = b.hp - power * (b.mode === "daze" ? 2 : 1);
  if (hp <= 0) return { ...enter(b, "gone"), hp: 0, sore: 0 };
  const pushed = b.kind === "slime" ? advance({ ...b, heading: towards(from.at, b.at) }, 0.9).at : b.at;
  return { ...b, hp, sore: 0, at: pushed, ...(b.kind === "slime" ? { mode: "roam" as const, t: 0, y: 0 } : {}) };
}
/** La bête fait mal seulement quand elle attaque : on l'évite en sautant ou en s'écartant. */
export function bites(b: Beast, hero: { at: Spot; y: number }): boolean {
  const away = between(b.at, hero.at);
  return b.kind === "slime" ? b.mode === "hop" && away < 0.95 && Math.abs(hero.y - b.y) < 0.6 : b.mode === "rush" && away < 1.35 && hero.y < 0.75;
}
/** Le corps du sanglier arrête le héros. */
export const bump = (b: Beast, at: Spot): Spot => {
  const away = between(b.at, at), body = b.kind === "boar" ? 0.95 : 0.6;
  if (b.mode === "gone" || away >= body || away < 0.001) return at;
  return { x: b.at.x + ((at.x - b.at.x) / away) * body, z: b.at.z + ((at.z - b.at.z) / away) * body };
};
