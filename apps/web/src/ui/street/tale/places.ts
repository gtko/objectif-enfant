/** Les lieux de l'histoire, sur la carte du royaume. */
import type { Spot } from "../ground";
import type { Place } from "./chapters";

interface Site extends Spot { /** Rayon gardé sans arbre. */ r: number; /** Repaire d'un chef : on y entre de plus loin. */ den?: boolean }
export const PLACES: Readonly<Record<Place, Site>> = {
  flamme: { x: -9, z: 46, r: 9 }, taniere: { x: 104, z: 66, r: 16, den: true },
  port: { x: -330, z: 130, r: 9 }, moulin: { x: -190.7, z: 71.7, r: 9 }, pre: { x: -160, z: 30, r: 16, den: true },
};
export const PLACE_NAMES: Readonly<Record<Place, string>> = { flamme: "la Flamme de Valdoré", taniere: "la tanière du grand sanglier", port: "la place de Port-Mouette", moulin: "le moulin de Perrine", pre: "le grand pré" };
/** On est arrivé quand on est aussi près. */
export const ARRIVED = 7.5;
export const awayFrom = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.z - b.z);
export const reached = (place: Place, at: Spot): boolean => awayFrom(PLACES[place], at) < (PLACES[place].den ? PLACES[place].r - 1 : ARRIVED);
/** Personne ne fait pousser un arbre au milieu d'une cinématique. */
export const inClearing = (p: Spot): boolean => Object.values(PLACES).some((c) => awayFrom(c, p) < c.r);
