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

export function nextQuality(q: Quality, averageMs: number): Quality {
  if (q.frozen || averageMs <= SLOW_MS) return q;
  const lower = STEPS.find((s) => s < q.ratio);
  return lower === undefined ? { ...q, frozen: true } : { ratio: lower, frozen: false };
}
