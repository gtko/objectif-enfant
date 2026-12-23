/** Lien entre l'écran de la rue et le monde 3D. Aucune dépendance à three.js : l'écran s'affiche tout de suite. */
import { useSyncExternalStore } from "react";
import type { Tier } from "./gauge";
import type { Spot } from "./ground";
import type { Place, Target } from "./guide";
import type { Npc } from "./missions";
import { type Act, choose, FRESH as FRESH_SAVE, type Line, type Save, talk, type Turn } from "./quest";
import { keepSave } from "./save";
import { heartsOf, trade } from "./shop";
import { hush, say, sfx } from "./voice";

/** Ce qui est assez proche pour agir : un habitant, ou le passage entre la ville et la clairière. */
export type Near = Npc | "gate" | null;
export interface StreetHud {
  status: "loading" | "ready" | "failed";
  /** L'enfant a appuyé sur « Jouer ». */
  playing: boolean;
  /** Avancement du chargement, de 0 à 1. */
  part: number;
  near: Near; place: Place;
  save: Save; line: Line | null; shop: boolean;
  hearts: number;
  /** Vie du sanglier, de 0 à 1 ; `null` hors combat. */
  foe: number | null;
  /** Annonce brève au milieu de l'écran. */
  shout: string | null;
  api: string; tier: Tier; fps: number; worst: number;
}
const FRESH: StreetHud = { status: "loading", playing: false, part: 0, near: null, place: "town", save: FRESH_SAVE, line: null, shop: false, hearts: 4, foe: null, shout: null, api: "", tier: "high", fps: 0, worst: 0 };
let hud = FRESH;
const watchers = new Set<() => void>();
export const streetNow = (): StreetHud => hud;
/** Les écrans ne sont prévenus que si quelque chose change. */
export function tell(next: Partial<StreetHud>): void {
  if (Object.entries(next).every(([key, value]) => hud[key as keyof StreetHud] === value)) return;
  hud = { ...hud, ...next };
  watchers.forEach((run) => run());
}
export function resetStreet(): void { tell(FRESH); }
const watch = (run: () => void): (() => void) => { watchers.add(run); return () => { watchers.delete(run); }; };
export const useStreet = (): StreetHud => useSyncExternalStore(watch, streetNow);

/** Garde la partie sur l'appareil et prévient l'écran. */
export function store(save: Save): void {
  if (save === hud.save) return;
  if (save.coins > hud.save.coins) sfx("ecus");
  keepSave(save);
  tell({ save });
}
function follow({ save, line, event }: Turn): void {
  store(save);
  tell({ line, shop: event === "shop" });
  if (line) say(line.voice, line.who); else hush();
}
export const speakTo = (who: Npc): void => follow(talk(hud.save, who));
export const pick = (act: Act): void => follow(choose(hud.save, act));
export const buy = (id: string): void => store(trade(hud.save, id));
/** Boit une potion : deux cœurs de plus. */
export function drink(): void {
  const { save, hearts } = hud, full = heartsOf(save);
  if (save.potions < 1 || hearts >= full) return;
  store({ ...save, potions: save.potions - 1 });
  tell({ hearts: Math.min(full, hearts + 2) });
}
/** Demandes de l'écran au monde 3D, lues à l'image suivante. */
export const wish = { travel: false };
/** Ce que dessinent la boussole et la mini-carte ; mis à jour à chaque image, sans passer par React. */
export const radar: { hero: Spot; heading: number; yaw: number; target: Target | null; /** Point à viser. */ way: Spot | null; folks: readonly Spot[]; beasts: readonly Spot[]; houses: readonly number[][] } = { hero: { x: 0, z: 0 }, heading: 0, yaw: 0, target: null, way: null, folks: [], beasts: [], houses: [] };
