/** Les bêtes autour du héros : les troupeaux apparaissent quand on approche, se battent, puis reviennent plus tard. */
import type { Group, Scene } from "three/webgpu";
import { type BeastActor, castBestiary, GOLDEN } from "../bestiaire/cast";
import { type Arena, type Beast, bites, bump, type Reach, spawnHerd, stepBeast, strike } from "../bestiaire/rules";
import { speciesOf } from "../bestiaire/species";
import type { Spot } from "../ground";
import type { Runner } from "../hero";
import { gild } from "../late/golden";
import type { Matter } from "../matter";
import { awayFrom } from "../tale/places";
import type { Noise } from "../voice";
import type { Herd } from "./herds";

/** Distance d'apparition, distance d'oubli, secondes avant le retour d'un troupeau vaincu. */
export const COME = 62, LEAVE = 80, BACK = 50;
/** Répit après une morsure. */
const SAFE = 1.5;

interface Band { key: string; arena: Arena; beasts: Beast[]; actors: BeastActor[]; /** Temps depuis l'arrivée : les bêtes grandissent au lieu de surgir. */ age: number }
export interface Pack {
  readonly beasts: readonly Beast[];
  /** Fait venir un chef ou des gardiens, ou les renvoie. */
  summon(guests: readonly Beast[] | null, den?: Arena): void;
  /** Gardiens encore debout ; `null` s'il n'y en a pas. */
  readonly guards: number | null;
  /** Avance d'un pas. `hurt` : le héros vient de perdre un cœur. */
  step(hero: Runner, dt: number): { hurt: boolean; at: Spot };
  /** Donne un coup ; rend les bêtes vaincues. */
  hit(hero: Runner, power: number, reach?: Reach): Beast[];
  /** Ce troupeau a été vaincu et n'est pas encore revenu. */
  resting(key: string): boolean;
  /** Les bêtes se cachent pendant une cinématique. */
  hide(hidden: boolean): void;
}
export interface PackStock { herds: readonly Herd[]; models: Group; matter: Matter; /** Terrain autour d'un repaire. */ den(at: Spot, r: number): Arena; noise(name: Noise, volume?: number): void; /** Hasard des bêtes dorées. */ luck?(): number }

const alive = (list: readonly Beast[]): Beast[] => list.filter((b) => b.mode !== "gone");
/** Une bête qui attaque s'entend. */
function hear(before: Beast, after: Beast, noise: PackStock["noise"]): void {
  if (before.mode === after.mode) return;
  const { style } = speciesOf(after.id);
  if (after.mode === "aim" && style !== "hop") noise("grogne", 0.45);
  if (after.mode === "rush" && style === "hop") noise("gelee", 0.3);
  if (after.mode === "daze" && style === "charge") noise("coup", 0.5);
}

export function openPack(scene: Scene, { herds, models, matter, den, noise, luck = Math.random }: PackStock): Pack {
  const bands = new Map<string, Band>(), rest = new Map<string, number>();
  let safe = 0, look = 0, hidden = false;
  const all = (): Beast[] => [...bands.values()].flatMap((b) => b.beasts);
  const open = (key: string, arena: Arena, beasts: Beast[]): void => {
    const actors = beasts.map((b) => castBestiary(b.id, models, matter, b.gold ? GOLDEN : b.boss));
    actors.forEach((a) => { a.root.visible = false; scene.add(a.root); });
    bands.set(key, { key, arena, beasts, actors, age: 0 });
  };
  const close = (key: string): void => { bands.get(key)?.actors.forEach((a) => a.root.removeFromParent()); bands.delete(key); };
  /** Deux fois par seconde : qui arrive, qui s'en va. */
  const muster = (at: Spot): void => {
    for (const h of herds) {
      const far = awayFrom(h.at, at), known = bands.get(h.key);
      if (known && (far > LEAVE || (!alive(known.beasts).length && (known.beasts[0]?.t ?? 0) > 2))) { if (far <= LEAVE) rest.set(h.key, BACK); close(h.key); }
      if (!known && far < COME && !(rest.get(h.key) ?? 0)) { const arena = den(h.at, h.r); open(h.key, arena, gild(spawnHerd(arena, h.id, h.count, h.seed), luck(), luck())); }
    }
  };
  return {
    get beasts() { return all(); },
    get guards() { const band = bands.get("boss"); return band ? alive(band.beasts).length : null; },
    summon: (guests, arena) => { if (!guests) { close("boss"); return; } if (arena && !bands.has("boss")) open("boss", arena, [...guests]); },
    resting: (key) => rest.has(key),
    hide: (now) => { hidden = now; if (now) for (const { actors } of bands.values()) actors.forEach((a) => { a.root.visible = false; }); },
    step: (hero, dt) => {
      safe -= dt;
      look -= dt;
      for (const [key, left] of rest) if (left - dt <= 0) rest.delete(key); else rest.set(key, left - dt);
      if (look <= 0) { look = 0.5; muster(hero.at); }
      let hurt = false, at = hero.at;
      for (const band of bands.values()) {
        const { arena, actors } = band, high = hero.y - arena.floor(hero.at);
        band.age += dt;
        const grown = Math.min(1, 0.05 + band.age * 2);
        band.beasts = band.beasts.map((b, i) => {
          const next = hidden ? b : stepBeast(b, arena, hero.at, dt), actor = actors[i];
          hear(b, next, noise);
          if (actor) { actor.show(next, dt); actor.root.position.y += arena.floor(next.at); actor.root.scale.multiplyScalar(grown); actor.root.visible &&= !hidden; }
          return next;
        });
        if (hidden) continue;
        hurt ||= safe <= 0 && band.beasts.some((b) => bites(b, { at: hero.at, y: high }));
        if (high < 0.7) at = band.beasts.reduce((p, b) => bump(b, p), at);
      }
      if (hurt) { safe = SAFE; noise("coup", 0.8); }
      return { hurt, at };
    },
    hit: ({ at, heading }, power, reach) => {
      const lost: Beast[] = [], from = reach ? { at, heading, reach } : { at, heading };
      let touched = false;
      for (const band of bands.values()) band.beasts = band.beasts.map((b) => {
        const next = strike(b, band.arena, from, power);
        touched ||= next !== b;
        if (next !== b && next.mode === "gone") lost.push(next);
        return next;
      });
      if (touched) noise("coup", 0.8);
      return lost;
    },
  };
}
