/**
 * État partagé entre les écrans et le décor 3D : où se trouve la caméra et la force du phare du château.
 * Aucune dépendance à three.js ici : le décor est chargé à part, les écrans n'attendent jamais après lui.
 */
import { useEffect, useSyncExternalStore } from "react";

/** `world` : le jeu, la caméra suit le héros. `hero` : l'écran du personnage a sa propre scène 3D, le décor se met en pause. */
export type Place = "welcome" | "world" | "kid" | "shop" | "history" | "hero" | "parent";
export interface SceneState {
  place: Place;
  /** Part des points de la période déjà en poche (0 à 1) : plus elle monte, plus le phare du château brille. */
  power: number;
  /** Nombre de fêtes lancées ; chaque hausse tire un feu d'artifice au-dessus du château. */
  cheers: number;
}

let state: SceneState = { place: "welcome", power: 0.5, cheers: 0 };

const watchers = new Set<() => void>();
const watch = (run: () => void): (() => void) => { watchers.add(run); return () => watchers.delete(run); };

export const sceneState = (): SceneState => state;

export function setScene(next: Partial<Pick<SceneState, "place" | "power">>): void {
  state = { ...state, ...next, power: Math.min(1, Math.max(0, next.power ?? state.power)) };
  watchers.forEach((run) => run());
}

export function cheer(): void {
  state = { ...state, cheers: state.cheers + 1 };
}

/** Vrai quand l'enfant est sur l'écran « Aventure » : le seul qui montre le décor 3D. */
export const useInWorld = (): boolean => useSyncExternalStore(watch, () => state.place === "world");

/** Emmène la caméra vers un lieu du décor tant que l'écran est affiché. */
export function usePlace(place: Place, power = 0.5): void {
  useEffect(() => setScene({ place, power }), [place, power]);
}
