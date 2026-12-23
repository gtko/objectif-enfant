/** Quand la poussière se lève et quand les étoiles tournent. Règles pures. */
import { POOF } from "./pose";
import { type Puff, ring } from "./puffs";
import { type Beast, BEATS, type Mode, traitsOf } from "./rules";
import { type SpeciesId, speciesOf } from "./species";

/** Ceux dont le coup fait trembler le sol, en plus des chefs. */
const HEAVY: ReadonlySet<SpeciesId> = new Set<SpeciesId>(["golem", "souche"]);
/** Une bouffée derrière une bête lancée, toutes les tant de secondes. */
const TRAIL = 0.09;
/** Instants de la défaite et du coup où la poussière se lève. */
const FALL = 0.4, SLAM = 0.16;

/** Un point au sol, devant la bête (ou derrière, si `far` est négatif). */
const spot = (b: Beast, far: number): { x: number; y: number; z: number } => ({ x: b.at.x + Math.sin(b.heading) * far, y: b.y + 0.05, z: b.at.z + Math.cos(b.heading) * far });
/** La poussière levée entre deux images : sous la charge, à l'atterrissage, au coup qui touche le sol, à la fin. `was` : l'image d'avant. */
export function dustOf(b: Beast, was: { mode: Mode; t: number }, scale: number): Puff[] {
  const { style, boss, size } = traitsOf(b), kick = { size: 0.13 * scale ** 0.6, push: 1.3, seed: b.seed + Math.floor(b.t * 60) }, passed = (moment: number): boolean => was.t < moment && b.t >= moment;
  if (b.mode === "gone") {
    if (passed(FALL)) return ring(spot(b, 0), 6, kick);
    return passed(POOF) ? ring({ ...spot(b, 0), y: b.y + 0.25 * scale }, 14, { ...kick, size: 0.2 * scale ** 0.7, push: 1.5 }) : [];
  }
  if (b.mode === "daze") return was.mode === "rush" && (style === "hop" || style === "charge") ? ring(spot(b, 0), 7, kick) : [];
  if (b.mode !== "rush") return [];
  if (style === "charge") return Math.floor(b.t / TRAIL) > Math.floor(was.t / TRAIL) ? ring(spot(b, -size), 1, { ...kick, push: 0.7 }) : [];
  return style === "swipe" && (boss || HEAVY.has(b.id)) && passed(SLAM) ? ring(spot(b, size * 1.4), 9, { ...kick, push: 1.9 }) : [];
}
/** Force des étoiles, de 0 à 1 : seulement quand la bête est vraiment étourdie, au moment où les coups comptent double. */
export function starsOf(b: Beast): number {
  const { daze } = BEATS[traitsOf(b).style];
  return b.mode === "daze" && daze > 0.5 && !speciesOf(b.id).animal ? Math.max(0, Math.min(1, (b.t - 0.2) * 5, (daze - b.t) * 5)) : 0;
}
