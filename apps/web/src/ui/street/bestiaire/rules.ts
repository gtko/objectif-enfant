/** La vie des bêtes dans leur arène : se promener, repérer le héros, attaquer, se sauver, rentrer. Règles pures, sans affichage. */
import { type Box, pushOut, type Spot } from "../ground";
import { type Boss, bossOf, type LootId, type SpeciesId, speciesOf, type Style } from "./species";

/** Le rond où vivent les bêtes. Leur hauteur `y` se compte au-dessus de `floor`. */
export interface Arena { x: number; z: number; r: number; boxes: readonly Box[]; floor(p: Spot): number }
/** roam : calme. chase : approche. aim : se prépare, on le voit venir. rush : attaque. daze : étourdi. flee : se sauve. home : rentre chez lui. */
export type Mode = "roam" | "chase" | "aim" | "rush" | "daze" | "flee" | "home" | "gone";
export interface Shot { at: Spot; heading: number; t: number }
export interface Beast {
  id: SpeciesId; boss?: string;
  at: Spot; y: number; heading: number; hp: number; /** Vie au départ, si elle n'est pas celle de l'espèce. */ most?: number; mode: Mode;
  /** Temps passé dans cet état. */
  t: number;
  /** Temps depuis le dernier coup reçu, pour l'affichage. */
  sore: number;
  /** Sa place dans l'arène, où elle rentre. */
  home: Spot;
  /** Pour que deux bêtes voisines ne marchent pas du même pas. */
  seed: number;
  /** La boule lancée, tant qu'elle vole. */
  shot: Shot | null;
  /** Version dorée, très rare. */
  gold?: boolean;
}
export interface Foe { at: Spot; y: number }

/** Au-delà, une bête calme ignore le héros. */
export const SIGHT = 12;
/** Un animal lève la tête et part quand on est aussi près. */
export const WARY = 5.5;
const SPRINT = 6, SHOT_SPEED = 5.5, SHOT_LIFE = 2.4, STROLL = 3.2;

interface Beat { /** Distance d'attaque. */ near: number; /** Temps d'approche au moins. */ wait: number; aim: number; rush: number; speed: number; daze: number }
/** Le rythme de chaque façon de se battre. La préparation reste longue : un enfant doit avoir le temps de s'écarter. */
export const BEATS: Readonly<Record<Style, Beat>> = {
  hop: { near: 11, wait: 0.2, aim: 0.75, rush: 0.62, speed: 2.9, daze: 0.15 },
  charge: { near: 8, wait: 1.1, aim: 1.15, rush: 1.4, speed: 9, daze: 2.4 },
  swoop: { near: 5, wait: 1.3, aim: 0.8, rush: 0.9, speed: 7.5, daze: 1.6 },
  swipe: { near: 1.3, wait: 0.5, aim: 0.8, rush: 0.4, speed: 0.6, daze: 1.5 },
  spit: { near: 8, wait: 1.5, aim: 0.9, rush: 0.3, speed: 0, daze: 1.2 },
  flee: { near: 0, wait: 0, aim: 0, rush: 0, speed: 0, daze: 1.9 },
};

export interface Traits { boss: Boss | undefined; hp: number; size: number; coins: number; style: Style; pace: number }
export function traitsOf(b: Pick<Beast, "id" | "boss">): Traits {
  const s = speciesOf(b.id), boss = bossOf(b.boss);
  return { boss, hp: boss?.hp ?? s.hp, size: s.size * (boss?.scale ?? 1), coins: boss?.coins ?? s.coins, style: s.style, pace: s.pace };
}
export const lifeOf = (b: Beast): number => b.hp / (b.most ?? traitsOf(b).hp);

/** Hasard qui rend toujours la même valeur pour les mêmes nombres, de 0 à 1. */
export function chance(seed: number, turn: number): number {
  const v = Math.sin(seed * 127.1 + turn * 311.7) * 43758.5453;
  return v - Math.floor(v);
}
const between = (a: Spot, b: Spot): number => Math.hypot(b.x - a.x, b.z - a.z);
const towards = (a: Spot, b: Spot): number => Math.atan2(b.x - a.x, b.z - a.z);
const veer = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const turnTo = (from: number, to: number, t: number): number => from + veer(from, to) * Math.min(1, t);
const enter = (b: Beast, mode: Mode): Beast => ({ ...b, mode, t: 0 });

/** Garde un point dans l'arène, hors des obstacles. */
function hold(arena: Arena, want: Spot, size: number): Spot {
  const inside = (p: Spot): Spot => {
    const far = between(arena, p), edge = Math.max(0.5, arena.r - size);
    return far > edge ? { x: arena.x + ((p.x - arena.x) * edge) / far, z: arena.z + ((p.z - arena.z) * edge) / far } : p;
  };
  return inside(pushOut(arena.boxes, inside(want), size));
}
function advance(b: Beast, arena: Arena, dist: number): { at: Spot; blocked: boolean } {
  const want = { x: b.at.x + Math.sin(b.heading) * dist, z: b.at.z + Math.cos(b.heading) * dist }, at = hold(arena, want, traitsOf(b).size);
  return { at, blocked: between(at, want) > 0.01 };
}
const walk = (b: Beast, arena: Arena, heading: number, dist: number): Beast => { const turned = { ...b, heading }; return { ...turned, at: advance(turned, arena, dist).at }; };

const fresh = (id: SpeciesId, home: Spot, seed: number, boss?: Boss): Beast => ({ id, ...(boss ? { boss: boss.id } : {}), at: home, home, y: 0, heading: chance(seed, 0) * Math.PI * 2, hp: boss?.hp ?? speciesOf(id).hp, mode: "roam", t: chance(seed, 1) * STROLL, sore: 9, seed, shot: null });
/** Pose un groupe de bêtes en rond autour du centre. */
export const spawnHerd = (arena: Arena, id: SpeciesId, count: number, seed = 1): Beast[] => Array.from({ length: count }, (_, i) => {
  const turn = ((i + chance(seed, 7)) / count) * 2 * Math.PI, far = count === 1 ? 0 : arena.r * 0.5;
  return fresh(id, hold(arena, { x: arena.x + Math.sin(turn) * far, z: arena.z + Math.cos(turn) * far }, speciesOf(id).size), seed + i);
});
export const spawnBoss = (arena: Arena, boss: Boss, seed = 1): Beast => fresh(boss.kind, hold(arena, arena, speciesOf(boss.kind).size * boss.scale), seed, boss);

/** La bête voit le héros : il est assez près, et encore dans l'arène. */
const sees = (b: Beast, arena: Arena, hero: Spot): boolean => between(arena, hero) <= arena.r + 1 && between(b.at, hero) < SIGHT + traitsOf(b).size;

/** Marche un peu, s'arrête un peu, sans s'éloigner de sa place. */
function stroll(b: Beast, arena: Arena, dt: number): Beast {
  const turn = Math.floor(b.t / STROLL), resting = b.t % STROLL > STROLL * 0.55;
  if (resting) return b;
  const goal = between(b.at, b.home) > 4 ? towards(b.at, b.home) : chance(b.seed, turn + 2) * Math.PI * 2, slow = Math.max(0.5, traitsOf(b).pace * 0.6);
  return walk(b, arena, turnTo(b.heading, goal, dt * 2.5), slow * dt);
}
function goHome(b: Beast, arena: Arena, dt: number): Beast {
  // Un obstacle sur le chemin : au bout de quelques secondes, elle reprend sa vie sur place.
  if (between(b.at, b.home) < 0.6 || b.t > 8) return { ...enter(b, "roam"), hp: b.most ?? traitsOf(b).hp };
  return walk(b, arena, turnTo(b.heading, towards(b.at, b.home), dt * 5), Math.min(between(b.at, b.home), Math.max(2.2, traitsOf(b).pace) * dt));
}

/** Loin du héros ; contre le bord, l'animal file le long du cercle. */
function escape(b: Beast, arena: Arena, hero: Spot): number {
  const away = towards(hero, b.at);
  if (between(arena, b.at) < arena.r - 2.5) return away;
  const out = towards(arena, b.at), side = veer(out, away) >= 0 ? 1 : -1;
  return out + side * (Math.PI / 2 + 0.25);
}
function stepAnimal(b: Beast, arena: Arena, hero: Spot, dt: number): Beast {
  const away = between(b.at, hero);
  if (b.mode === "flee") return b.t > 1.6 ? enter(b, "daze") : walk(b, arena, turnTo(b.heading, escape(b, arena, hero), dt * 7), SPRINT * dt);
  // Essoufflé : il trottine, c'est le moment de le rattraper.
  if (b.mode === "daze") return b.t > BEATS.flee.daze ? enter(b, away < SIGHT ? "flee" : "roam") : walk(b, arena, turnTo(b.heading, escape(b, arena, hero), dt * 3), 1 * dt);
  return away < WARY ? enter(b, "flee") : stroll(b, arena, dt);
}

/** S'approche ; ceux qui lancent des boules gardent leurs distances. */
function approach(b: Beast, arena: Arena, hero: Spot, dt: number): Beast {
  const { style, pace, size } = traitsOf(b), beat = BEATS[style], away = between(b.at, hero), heading = turnTo(b.heading, towards(b.at, hero), dt * 4);
  if (away < beat.near + size && b.t > beat.wait) return enter({ ...b, heading }, "aim");
  if (style === "spit" && away < 3.5 + size) return { ...b, heading, at: advance({ ...b, heading: heading + Math.PI }, arena, pace * 0.7 * dt).at };
  const stop = style === "swipe" ? 0.9 + size : 2.5 + size;
  return away > stop ? walk(b, arena, heading, pace * dt) : { ...b, heading };
}
function attack(b: Beast, arena: Arena, dt: number): Beast {
  const { style } = traitsOf(b), beat = BEATS[style], { at, blocked } = advance(b, arena, beat.speed * dt), over = b.t > beat.rush || (blocked && style === "charge");
  const y = style === "hop" && !over ? Math.sin((b.t / beat.rush) * Math.PI) * 0.85 : 0;
  return over ? { ...enter(b, "daze"), at, y: 0 } : { ...b, at, y };
}
const launch = (b: Beast): Shot => ({ at: { x: b.at.x + Math.sin(b.heading) * traitsOf(b).size, z: b.at.z + Math.cos(b.heading) * traitsOf(b).size }, heading: b.heading, t: 0 });
function stepMonster(b: Beast, arena: Arena, hero: Spot, dt: number): Beast {
  const { style } = traitsOf(b), beat = BEATS[style], seen = sees(b, arena, hero);
  if (b.mode === "home") return seen ? enter(b, "chase") : goHome(b, arena, dt);
  if (b.mode === "roam") return seen ? enter(b, "chase") : stroll(b, arena, dt);
  if (b.mode === "rush") return attack(b, arena, dt);
  if (!seen) return enter(b, "home");
  if (b.mode === "daze") return b.t > beat.daze ? enter(b, "chase") : b;
  if (b.mode !== "aim") return approach(b, arena, hero, dt);
  // Il vise, puis ne tourne plus : c'est là qu'on s'écarte.
  const heading = b.t < beat.aim * 0.7 ? turnTo(b.heading, towards(b.at, hero), dt * 4) : b.heading;
  return b.t > beat.aim ? { ...enter(b, "rush"), shot: style === "spit" ? launch(b) : b.shot } : { ...b, heading };
}
function fly(shot: Shot | null, arena: Arena, dt: number): Shot | null {
  if (!shot) return null;
  const at = { x: shot.at.x + Math.sin(shot.heading) * SHOT_SPEED * dt, z: shot.at.z + Math.cos(shot.heading) * SHOT_SPEED * dt }, wall = between(at, pushOut(arena.boxes, at, 0.15)) > 0;
  return shot.t + dt > SHOT_LIFE || wall ? null : { ...shot, at, t: shot.t + dt };
}
export function stepBeast(b: Beast, arena: Arena, hero: Spot, dt: number): Beast {
  const older: Beast = { ...b, t: b.t + dt, sore: b.sore + dt, shot: fly(b.shot, arena, dt) };
  if (b.mode === "gone") return { ...older, shot: null };
  return speciesOf(b.id).animal ? stepAnimal(older, arena, hero, dt) : stepMonster(older, arena, hero, dt);
}

/** Où porte un coup : distance, et angle de chaque côté. */
export interface Reach { far: number; arc: number }
const BLADE: Reach = { far: 1.65, arc: 1.35 };
/** Le coup touche ce qui est devant, à portée. Une bête étourdie prend double dégât. */
export function strike(b: Beast, arena: Arena, from: { at: Spot; heading: number; reach?: Reach }, power: number): Beast {
  const { size, boss } = traitsOf(b), { far, arc } = from.reach ?? BLADE, away = between(from.at, b.at), off = Math.abs(veer(from.heading, towards(from.at, b.at)));
  if (b.mode === "gone" || away > far + size || (off > arc && away > 0.4 + size)) return b;
  const hp = b.hp - power * (b.mode === "daze" ? 2 : 1);
  if (hp <= 0) return { ...enter(b, "gone"), hp: 0, y: 0, sore: 0, shot: null };
  if (speciesOf(b.id).animal) return { ...enter(b, "flee"), hp, sore: 0 };
  const hurt: Beast = { ...b, hp, sore: 0, ...(b.mode === "roam" || b.mode === "home" ? { mode: "chase" as const, t: 0 } : {}) };
  // Les petits reculent ; les gros et les chefs tiennent bon.
  return boss || size > 0.6 ? hurt : { ...hurt, y: 0, at: advance({ ...hurt, heading: towards(from.at, b.at) }, arena, 0.7).at, ...(b.mode === "rush" ? { mode: "daze" as const, t: 0 } : {}) };
}

/** Une bête ne fait mal que pendant son attaque : on l'évite en sautant ou en s'écartant. */
export function bites(b: Beast, hero: Foe): boolean {
  if (b.shot && between(b.shot.at, hero.at) < 0.55 && hero.y < 0.9) return true;
  if (b.mode !== "rush") return false;
  const { size, style } = traitsOf(b), away = between(b.at, hero.at);
  switch (style) {
    case "hop": return away < size + 0.4 && Math.abs(hero.y - b.y) < 0.6;
    case "swipe": return away < size + 1.2 && Math.abs(veer(b.heading, towards(b.at, hero.at))) < 1 && hero.y < 0.75;
    case "charge": case "swoop": return away < size + 0.55 && hero.y < 0.75;
    default: return false;
  }
}
/** Le corps de la bête arrête le héros. */
export function bump(b: Beast, at: Spot): Spot {
  const away = between(b.at, at), body = traitsOf(b).size + 0.25;
  if (b.mode === "gone" || away >= body || away < 0.001) return at;
  return { x: b.at.x + ((at.x - b.at.x) / away) * body, z: b.at.z + ((at.z - b.at.z) / away) * body };
}
/** Ce que laisse une bête vaincue. Même graine, même butin ; un chef laisse toujours tout. */
export function spoils(b: Beast, seed: number): { coins: number; loots: LootId[] } {
  const { coins, boss } = traitsOf(b);
  return { coins, loots: speciesOf(b.id).drops.filter(([, odds], i) => boss || chance(seed, i + 11) < odds).map(([loot]) => loot) };
}
