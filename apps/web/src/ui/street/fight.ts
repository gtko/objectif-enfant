/** Une chasse en cours : fait vivre les monstres, compte les cœurs, dit quand un monstre est vaincu. */
import type { Group, Scene } from "three/webgpu";
import { type BeastActor, castBeast } from "./beasts";
import { type Arena, type Beast, bites, bump, HP, spawn, stepBeast, strike } from "./hunt";
import type { Runner } from "./hero";
import type { Matter } from "./matter";
import type { Noise } from "./voice";

export interface Fight {
  readonly beasts: readonly Beast[];
  open(kind: Beast["kind"], count: number, home: Arena): void;
  close(): void;
  /** Avance d'un pas. `hurt` : le héros vient de perdre un cœur. */
  step(hero: Runner, dt: number): { hurt: boolean; at: Runner["at"] };
  /** Donne un coup ; rend le nombre de monstres vaincus. */
  hit(hero: Runner, power: number): number;
}
const SAFE = 1.5;

export function openFight(scene: Scene, stock: { beasts: Group; matter: Matter }, noise: (name: Noise, volume?: number) => void): Fight {
  let beasts: Beast[] = [], actors: BeastActor[] = [], safe = 0;
  const close = (): void => { actors.forEach((a) => a.root.removeFromParent()); beasts = []; actors = []; };
  const heard = (before: Beast, after: Beast): void => {
    if (before.mode === after.mode) return;
    if (after.mode === "hop") noise("gelee", 0.3);
    if (after.mode === "aim") noise("grogne", 0.7);
    if (after.mode === "daze") noise("coup", 0.5);
  };
  return {
    get beasts() { return beasts; },
    open: (kind, count, home) => {
      close();
      beasts = spawn(kind, count, home);
      actors = beasts.map(() => castBeast(kind, stock.beasts, stock.matter));
      scene.add(...actors.map((a) => a.root));
      safe = 0;
    },
    close,
    step: (hero, dt) => {
      safe -= dt;
      beasts = beasts.map((b) => { const next = stepBeast(b, hero.at, dt); heard(b, next); return next; });
      beasts.forEach((b, i) => { const actor = actors[i]; actor?.show(b, dt); if (actor) actor.root.position.y += b.home.floor(b.at); });
      const high = hero.y - (beasts[0]?.home.floor(hero.at) ?? 0), hurt = safe <= 0 && beasts.some((b) => bites(b, { at: hero.at, y: high }));
      if (hurt) { safe = SAFE; noise("coup", 0.8); }
      return { hurt, at: high < 0.7 ? beasts.reduce((at, b) => bump(b, at), hero.at) : hero.at };
    },
    hit: (hero, power) => {
      const before = beasts, alive = (list: readonly Beast[]): number => list.filter((b) => b.mode !== "gone").length;
      beasts = before.map((b) => strike(b, hero, power));
      if (beasts.some((b, i) => b !== before[i])) noise(beasts[0]?.kind === "slime" ? "gelee" : "coup", 0.8);
      return alive(before) - alive(beasts);
    },
  };
}
/** Vie restante d'un monstre, de 0 à 1. */
export const lifeOf = (b: Beast): number => b.hp / HP[b.kind];
