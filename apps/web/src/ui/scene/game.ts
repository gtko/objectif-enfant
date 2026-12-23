/**
 * Lien entre l'écran « Aventure » et le monde 3D : les commandes dans un sens, le score et les sons dans l'autre.
 * Aucune dépendance à three.js : l'écran s'affiche sans attendre le décor.
 */
import type { HeroKind } from "@objectif-enfant/core";
import { useSyncExternalStore } from "react";

/** Lieu où le héros peut entrer : l'onglet qui s'ouvre. */
export type Door = "home" | "shop" | "history" | "hero";
export interface Hud {
  /** `failed` : l'appareil ne sait pas afficher la 3D. */
  status: "loading" | "ready" | "failed";
  gems: number; gemsMax: number; chests: number; chestsMax: number;
  /** Monstres chassés depuis l'ouverture de l'écran. */
  pops: number;
  door: Door | null;
}
export type Cue = "gem" | "jump" | "land" | "swing" | "hit" | "pop" | "chest" | "all";

/** Commandes : `x` à droite et `y` vers l'avant, de -1 à 1 ; `turn` et `tilt` s'ajoutent jusqu'à l'image suivante. */
export const pad = { x: 0, y: 0, turn: 0, tilt: 0, jump: false, hit: false };
export function resetPad(): void { Object.assign(pad, { x: 0, y: 0, turn: 0, tilt: 0, jump: false, hit: false }); }

export interface Avatar { kind: HeroKind; stage: number }
let avatar: Avatar = { kind: "knight", stage: 1 };
export const avatarNow = (): Avatar => avatar;
export function setAvatar(next: Avatar): void { avatar = next; }

let hud: Hud = { status: "loading", gems: 0, gemsMax: 0, chests: 0, chestsMax: 0, pops: 0, door: null };
const watchers = new Set<() => void>();
export const hudNow = (): Hud => hud;
/** Met à jour le score ; les écrans ne sont prévenus que si quelque chose change. */
export function setHud(next: Partial<Hud>): void {
  if (Object.entries(next).every(([key, value]) => hud[key as keyof Hud] === value)) return;
  hud = { ...hud, ...next };
  watchers.forEach((run) => run());
}
const watch = (run: () => void): (() => void) => { watchers.add(run); return () => watchers.delete(run); };
export const useHud = (): Hud => useSyncExternalStore(watch, hudNow);

const ears = new Set<(cue: Cue) => void>();
export function onCue(run: (cue: Cue) => void): () => void { ears.add(run); return () => { ears.delete(run); }; }
export function cue(name: Cue): void { ears.forEach((run) => run(name)); }

const FOUND_KEY = "oe.kid.found";
export interface Found { day: string; gems: number[]; chests: number[] }
/** Trouvailles du jour, gardées sur l'appareil : cristaux et coffres reviennent chaque matin. */
export function readFound(day: string): Found {
  const none: Found = { day, gems: [], chests: [] };
  try {
    const saved = JSON.parse(localStorage.getItem(FOUND_KEY) ?? "null") as Found | null;
    return saved?.day === day && Array.isArray(saved.gems) && Array.isArray(saved.chests) ? saved : none;
  } catch {
    return none;
  }
}
export function saveFound(found: Found): void { localStorage.setItem(FOUND_KEY, JSON.stringify(found)); }
export const dayOf = (date: Date): string => `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
