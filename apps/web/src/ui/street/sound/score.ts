/** Ce que l'on doit entendre, d'après l'endroit et le moment. Règles pures : aucun son n'est joué ici. */
import type { Biome } from "../region/atlas";

/** Où est le héros, et ce qui se passe autour de lui. */
export interface Scene { biome: Biome; town: boolean; night: boolean; /** Un combat est en cours. */ fight: boolean; /** Une grande étendue d'eau est toute proche. */ sea: boolean }
export type Tune = "village" | "place" | "desert" | "chasse";
export type Bed = "ville" | "prairie" | "foret" | "marais" | "desert" | "montagne" | "mer" | "nuit";

/** Le fond sonore de l'endroit : un seul, toujours doux. */
export function bedOf({ biome, town, night, sea }: Scene): Bed {
  if (night) return "nuit";
  if (town) return "ville";
  return sea ? "mer" : biome;
}
/** Les airs qui vont avec l'endroit. Dehors, ils sont rares : on écoute surtout le vent et les oiseaux. */
export const tunesOf = ({ biome, fight }: Scene): readonly Tune[] => (fight ? ["chasse"] : biome === "desert" ? ["desert", "place"] : ["village", "place"]);

/** Silence entre deux airs, en secondes : en ville, puis dans la campagne. */
export const HUSH = { town: [40, 90], wild: [80, 160] } as const;
/** Le combat est fini depuis ce temps : sa musique s'en va. */
const CALM = 5;
export interface Jukebox { /** Air en cours. */ tune: Tune | null; /** Dernier air joué, pour ne pas le remettre. */ last: Tune | null; /** Secondes de silence qui restent. */ rest: number; /** Temps depuis le dernier combat. */ calm: number }
export const START: Jukebox = { tune: null, last: null, rest: 1.5, calm: 99 };

/** Avance d'un pas. `ended` : l'air en cours vient de finir. */
export function turnTo(box: Jukebox, scene: Scene, { dt, ended, luck }: { dt: number; ended: boolean; luck: number }): Jukebox {
  const calm = scene.fight ? 0 : box.calm + dt, [least, most] = HUSH[scene.town ? "town" : "wild"], pause = least + (most - least) * luck;
  if (scene.fight) return { ...box, calm, tune: "chasse", last: "chasse" };
  if (box.tune === "chasse") return calm < CALM ? { ...box, calm } : { ...box, calm, tune: null, rest: 12 };
  if (box.tune) return ended ? { ...box, calm, tune: null, rest: pause } : { ...box, calm };
  if (box.rest > dt) return { ...box, calm, rest: box.rest - dt };
  const fit = tunesOf(scene), fresh = fit.filter((t) => t !== box.last), tune = fresh[Math.floor(luck * fresh.length)] ?? fit[0] ?? null;
  return { tune, last: tune, rest: 0, calm };
}

/** Pas du héros : le sol, et combien d'enregistrements on en a. */
const GROUNDS = { pierre: 4, herbe: 2, boue: 1, sable: 4, neige: 3 } as const;
export type Floor = keyof typeof GROUNDS;
const FLOOR_OF: Readonly<Record<Biome, Floor>> = { prairie: "herbe", foret: "herbe", marais: "boue", desert: "sable", montagne: "neige" };
/** Valdoré est pavée ; ailleurs, on marche sur le sol du pays. */
export const floorOf = (biome: Biome, paved: boolean): Floor => (paved ? "pierre" : FLOOR_OF[biome]);
/** Le prochain pas, jamais deux fois le même quand on a le choix. */
export function stepFile(floor: Floor, last: string, luck: number): string {
  const all = Array.from({ length: GROUNDS[floor] }, (_, i) => `pas-${floor}-${i + 1}`), other = all.filter((f) => f !== last);
  return other[Math.floor(luck * other.length)] ?? (all[0] as string);
}
