/** Les lieux de l'histoire, sur la carte du royaume. */
import type { Spot } from "../ground";
import type { Place } from "./chapters";

interface Site extends Spot { /** Rayon gardé sans arbre. */ r: number; /** Repaire d'un chef : on y entre de plus loin. */ den?: boolean }
export const PLACES: Readonly<Record<Place, Site>> = {
  flamme: { x: -9, z: 46, r: 9 }, taniere: { x: 104, z: 66, r: 16, den: true },
  port: { x: -330, z: 130, r: 9 }, moulin: { x: -190.7, z: 71.7, r: 9 }, pre: { x: -160, z: 30, r: 16, den: true },
  chenevert: { x: 170, z: 250, r: 9 }, souche: { x: 116, z: 296, r: 6 }, rocher: { x: 70, z: 275, r: 8 }, clairiere: { x: 76, z: 225, r: 16, den: true },
  pontbrume: { x: 300, z: 420, r: 9 }, pont: { x: 300, z: 464, r: 8 }, ilot: { x: 300, z: 508, r: 16, den: true },
  roseline: { x: 440, z: 290, r: 9 }, hutte: { x: 346, z: 260, r: 8 }, brumes: { x: 420, z: 190, r: 16, den: true },
  oasis: { x: 430, z: 60, r: 9 }, puits: { x: 376, z: 92, r: 8 }, citerne: { x: 346, z: 66, r: 7 }, campement: { x: 388, z: 20, r: 9 }, nid: { x: 332, z: 20, r: 16, den: true },
  soleilune: { x: 470, z: -180, r: 9 }, ruines: { x: 516, z: -82, r: 8 }, temple: { x: 380, z: -86, r: 8 }, porte: { x: 428, z: -126, r: 16, den: true },
  caillou: { x: 230, z: -260, r: 9 }, falaise: { x: 320, z: -300, r: 9 }, col: { x: 170, z: -330, r: 16, den: true },
  givre: { x: 0, z: -390, r: 9 }, antre: { x: 40, z: -460, r: 16, den: true }, trone: { x: -32, z: -258, r: 16, den: true },
  lanterne: { x: 60, z: 430, r: 9 }, cabane: { x: -52.1, z: 341.4, r: 8 }, toile: { x: -30, z: 450, r: 16, den: true },
};
export const PLACE_NAMES: Readonly<Record<Place, string>> = { flamme: "la Flamme de Valdoré", taniere: "la tanière du grand sanglier", port: "la place de Port-Mouette", moulin: "le moulin de Perrine", pre: "le grand pré",
  chenevert: "la place de Chênevert", souche: "la vieille souche", rocher: "le rocher moussu", clairiere: "la clairière du vieux chêne", lanterne: "la place de Lanterne-les-Bois", cabane: "la vieille cabane", toile: "la grande toile",
  pontbrume: "la place de Pontbrume", pont: "le bord de l'eau", ilot: "l'îlot de la grenouille", roseline: "la place de Roseline", hutte: "la hutte d'Ortie", brumes: "le repaire du serpent",
  oasis: "la place de l'oasis", puits: "le premier puits", citerne: "le deuxième puits", campement: "le grand squelette", nid: "le nid du scorpion", soleilune: "la place de Soleilune", ruines: "les ruines gravées", temple: "le vieux temple", porte: "la porte de la ville",
  caillou: "la place de Fort-Caillou", falaise: "la falaise de Flocon", col: "le col du géant", givre: "la place de Haut-Givre", antre: "l'antre de Braise", trone: "la terrasse du roi",
};
/** On est arrivé quand on est aussi près. */
export const ARRIVED = 7.5;
export const awayFrom = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.z - b.z);
export const reached = (place: Place, at: Spot): boolean => awayFrom(PLACES[place], at) < (PLACES[place].den ? PLACES[place].r - 1 : ARRIVED);
/** Personne ne fait pousser un arbre au milieu d'une cinématique. */
export const inClearing = (p: Spot): boolean => Object.values(PLACES).some((c) => awayFrom(c, p) < c.r);
