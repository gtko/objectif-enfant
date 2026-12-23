/** Les bêtes dorées : très rares, elles rapportent un petit trésor et une étoile dans le livre. Règles pures. */
import type { Beast } from "../bestiaire/rules";

/** Une bête sur quarante environ, et ce qu'elle donne en plus. */
export const ODDS = 1 / 40, TREASURE = 25;
/** Une seule bête dorée par troupeau. `luck` et `turn` : deux nombres au hasard, de 0 à 1. */
export function gild(herd: readonly Beast[], luck: number, turn: number): Beast[] {
  const lucky = luck < ODDS * herd.length ? Math.floor(turn * herd.length) : -1;
  return herd.map((beast, i) => (i === lucky ? { ...beast, gold: true } : beast));
}
