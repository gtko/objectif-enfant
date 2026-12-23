/**
 * Qualité du décor : on part de la définition de l'écran, et on baisse par paliers si l'appareil peine
 * (vieille tablette, rendu logiciel). Le dernier palier fige le décor : l'application reste toujours fluide.
 */
export interface Quality { ratio: number; frozen: boolean }

const STEPS: readonly number[] = [1.5, 1, 0.7, 0.5];
/** Nombre d'images mesurées avant de décider. */
export const SAMPLE = 24;
/** Le décor vise une image toutes les 33 ms ; au-delà de cet écart moyen, l'appareil peine. */
export const SLOW_MS = 48;

export function firstQuality(deviceRatio: number): Quality {
  return { ratio: Math.min(STEPS[0] as number, Math.max(0.5, deviceRatio)), frozen: false };
}

/** Le jeu vise 60 images par seconde : il baisse plus tôt, et ne se fige que s'il est vraiment injouable. */
export const GAME_SLOW_MS = 30;
/** Au-delà, à la plus basse définition, le jeu est injouable. */
export const CRAWL_MS = 160;
/** Au-delà, baisser la définition ne suffira pas : on fige tout de suite pour rendre l'application à l'enfant. */
export const HOPELESS_MS = 400;

export function nextQuality(q: Quality, averageMs: number, playing = false): Quality {
  if (q.frozen || averageMs <= (playing ? GAME_SLOW_MS : SLOW_MS)) return q;
  if (averageMs > HOPELESS_MS) return { ...q, frozen: true };
  const lower = averageMs > CRAWL_MS && q.ratio > 0.5 ? 0.5 : STEPS.find((s) => s < q.ratio);
  if (lower !== undefined) return { ratio: lower, frozen: false };
  return playing && averageMs <= CRAWL_MS ? q : { ...q, frozen: true };
}

/** Assez d'images mesurées pour décider ; sur un appareil très lent, on n'attend pas les vingt-quatre. */
export const enough = (frames: number, spentMs: number): boolean => frames >= SAMPLE || (frames >= 3 && spentMs > 900 && spentMs / frames > CRAWL_MS);
