/** Les mouvements : pour chaque action et chaque instant (en secondes), la pose du héros. Aucun effet, donc facile à vérifier. */
export type HeroMove = "idle" | "attack" | "special" | "eat" | "sleep" | "cheer" | "jump";

export interface Pose {
  /** Avance vers l'adversaire, et hauteur du saut. */
  readonly forward: number;
  readonly up: number;
  /** Corps penché en avant ; allongé quand il vaut un quart de tour en arrière. */
  readonly lean: number;
  readonly spin: number;
  readonly nod: number;
  readonly armL: number;
  readonly armR: number;
  readonly legs: number;
  /** Ouverture des yeux, 0 à 1. */
  readonly eyes: number;
}

/** Durée d'une action, en secondes ; 0 = elle dure jusqu'à la suivante. */
export const MOVE_TIME: Readonly<Record<HeroMove, number>> = { idle: 0, sleep: 0, attack: 0.38, special: 1.05, eat: 1.9, cheer: 1.5, jump: 0.7 };

const REST: Pose = { forward: 0, up: 0, lean: 0, spin: 0, nod: 0, armL: 0, armR: -0.25, legs: 0, eyes: 1 };
/** Bosse de 0 à 1 puis retour à 0. */
const hump = (p: number): number => Math.sin(Math.min(1, Math.max(0, p)) * Math.PI);
const blink = (t: number): number => (t % 3.7 > 3.58 ? 0.1 : 1);

const POSES: Readonly<Record<HeroMove, (t: number, p: number) => Pose>> = {
  idle: (t) => ({ ...REST, up: Math.sin(t * 2.2) * 0.012, nod: Math.sin(t * 1.1) * 0.05, armL: Math.sin(t * 2.2) * 0.07, armR: -0.25 + Math.sin(t * 2.2 + 1) * 0.07, eyes: blink(t) }),
  sleep: (t) => ({ ...REST, up: 0.2 + Math.sin(t * 1.5) * 0.015, lean: -Math.PI / 2, armR: 0.1, armL: 0.1, eyes: 0.08 }),
  attack: (_, p) => ({ ...REST, forward: hump(p) * 0.85, up: hump(p) * 0.12, lean: hump(p) * 0.3, armR: -2.5 + p * 2.4, armL: 0.5 * hump(p), legs: hump(p) * 0.7 }),
  special: (_, p) => ({ ...REST, forward: hump(p) * 0.95, up: hump(p) * 0.55, lean: hump(p) * 0.2, spin: p * Math.PI * 4, armR: -1.6, armL: -1.6, legs: hump(p) * 0.6 }),
  eat: (t, p) => ({ ...REST, nod: 0.12 + Math.sin(t * 15) * 0.07 * hump(p), armL: -2.0 * Math.min(1, hump(p) * 2), eyes: Math.sin(t * 15) > 0.4 ? 0.3 : 1 }),
  cheer: (t, p) => ({ ...REST, up: Math.abs(Math.sin(p * Math.PI * 3)) * 0.25, armL: -2.8, armR: -2.8, nod: -0.15, legs: Math.sin(t * 9) * 0.25 }),
  jump: (_, p) => ({ ...REST, up: hump(p) * 0.5, armL: -1.6 * hump(p), armR: -1.6 * hump(p), legs: hump(p) * 0.4, spin: p * Math.PI * 2 }),
};

/** Pose du héros `t` secondes après le début de l'action. */
export function heroPose(move: HeroMove, t: number): Pose {
  const time = MOVE_TIME[move];
  return POSES[move](t, time > 0 ? Math.min(1, t / time) : 0);
}

export const moveOver = (move: HeroMove, t: number): boolean => MOVE_TIME[move] > 0 && t >= MOVE_TIME[move];
/** Moment où le coup touche. */
export const hitDelayMs = (move: "attack" | "special"): number => MOVE_TIME[move] * 500;

export type MonsterMove = "idle" | "hurt" | "fall" | "enter";
export const MONSTER_TIME: Readonly<Record<MonsterMove, number>> = { idle: 0, hurt: 0.28, fall: 0.8, enter: 0.6 };
export interface MonsterPose { readonly up: number; readonly back: number; readonly squash: number; readonly size: number; readonly flap: number; readonly spin: number }

export function monsterPose(move: MonsterMove, t: number): MonsterPose {
  const time = MONSTER_TIME[move];
  const p = time > 0 ? Math.min(1, t / time) : 0;
  const breath: MonsterPose = { up: Math.sin(t * 2.4) * 0.05 + 0.05, back: 0, squash: 1 + Math.sin(t * 2.4) * 0.05, size: 1, flap: Math.sin(t * 7) * 0.35, spin: 0 };
  if (move === "hurt") return { ...breath, up: 0, back: hump(p) * 0.3, squash: 1 - hump(p) * 0.25, spin: 0 };
  if (move === "fall") return { ...breath, up: hump(p) * 0.7, back: p * 0.8, squash: 1, size: Math.max(0.001, 1 - p), spin: p * 7 };
  if (move === "enter") return { ...breath, up: (1 - p) * 2, squash: 1 + hump(p) * 0.15, size: Math.max(0.001, p) };
  return breath;
}
