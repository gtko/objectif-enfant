/** Mesure de fluidité et choix de la qualité du rendu. Aucun rendu ici, donc facile à vérifier. */
export type Tier = "high" | "medium" | "low";
export interface TierSpec {
  /** Définition maximale, en pixels d'écran par pixel CSS. */
  ratio: number;
  /** Pixels dessinés au plus : sur un écran 4K, on dessine un peu moins fin plutôt que de ralentir. */
  pixels: number;
  /** Coins assombris (occlusion ambiante) et halos. */
  ao: boolean; bloom: boolean;
  shadow: number;
}
export const TIERS: Readonly<Record<Tier, TierSpec>> = {
  high: { ratio: 1.5, pixels: 3_700_000, ao: true, bloom: true, shadow: 2048 },
  medium: { ratio: 1.1, pixels: 2_100_000, ao: true, bloom: false, shadow: 2048 },
  low: { ratio: 0.8, pixels: 1_100_000, ao: false, bloom: false, shadow: 1024 },
};
/** Finesse du dessin pour cette qualité, cet écran et cette taille d'image. */
export const ratioOf = (tier: Tier, screen: number, area: number): number => Math.min(screen, TIERS[tier].ratio, Math.sqrt(TIERS[tier].pixels / Math.max(1, area)));
const DOWN: Readonly<Record<Tier, Tier>> = { high: "medium", medium: "low", low: "low" };

/** Objectif du plan : au moins 30 images par seconde sur la tablette des enfants. */
export const GOAL_FPS = 30;
/** Durée d'une mesure, en millisecondes. */
export const WINDOW_MS = 2000;

export interface Reading {
  /** Images par seconde en moyenne. */
  fps: number;
  /** Images par seconde pendant les pires moments (un vingtième des images les plus lentes). */
  worst: number;
}

export function readingOf(gaps: readonly number[]): Reading {
  if (gaps.length === 0) return { fps: 0, worst: 0 };
  const sorted = [...gaps].sort((a, b) => b - a), slow = sorted.slice(0, Math.max(1, Math.round(gaps.length / 20)));
  const mean = (list: readonly number[]): number => list.reduce((sum, ms) => sum + ms, 0) / list.length;
  return { fps: 1000 / mean(gaps), worst: 1000 / mean(slow) };
}

/** Baisse d'un cran si la moyenne reste sous l'objectif, avec une marge pour les combats et la foule. */
export const nextTier = (tier: Tier, { fps }: Reading): Tier => (fps > 0 && fps < GOAL_FPS * 1.2 ? DOWN[tier] : tier);

/** Accumule les écarts entre images et rend une mesure toutes les deux secondes. */
export class Gauge {
  private gaps: number[] = [];
  private spent = 0;
  /** Les premières images servent à charger et à compiler : elles ne comptent pas. */
  constructor(private skip = 20) {}
  push(ms: number): Reading | null {
    if (this.skip > 0) { this.skip--; return null; }
    this.gaps.push(ms);
    this.spent += ms;
    if (this.spent < WINDOW_MS) return null;
    const reading = readingOf(this.gaps);
    this.gaps = [];
    this.spent = 0;
    return reading;
  }
  /** Après un changement de qualité ou un retour d'arrière-plan. */
  reset(skip = 20): void { this.gaps = []; this.spent = 0; this.skip = skip; }
}
