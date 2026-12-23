/** Lien entre l'écran de la rue et le monde 3D. Aucune dépendance à three.js : l'écran s'affiche tout de suite. */
import { useSyncExternalStore } from "react";
import type { Tier } from "./gauge";
import { type Line, START, type Story } from "./story";

export interface StreetHud {
  status: "loading" | "ready" | "failed";
  /** Avancement du chargement, de 0 à 1. */
  part: number;
  /** Habitant assez proche pour lui parler. */
  near: string | null;
  story: Story;
  line: Line | null;
  api: string; tier: Tier; fps: number; worst: number;
}
const FRESH: StreetHud = { status: "loading", part: 0, near: null, story: START, line: null, api: "", tier: "high", fps: 0, worst: 0 };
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
