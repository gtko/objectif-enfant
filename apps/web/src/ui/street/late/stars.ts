/** Après le niveau 10, l'expérience donne des étoiles : chacune se change en un petit bonus au choix. Règles pures. */
import type { Save } from "../quest";
import { STEPS } from "../tale/ranks";

export const PICKS = ["heart", "power", "purse"] as const;
export type Pick = (typeof PICKS)[number];
export type Picks = Readonly<Record<Pick, number>>;
export const NO_PICKS: Picks = { heart: 0, power: 0, purse: 0 };
/** Expérience d'une étoile, une fois le dernier niveau atteint. */
export const STAR = 500;
/** Au-delà, les cœurs ne tiendraient plus à l'écran. */
export const HEARTS_MAX = 5;

type Hopeful = { xp: number; picks: Picks };
const beyond = (xp: number): number => Math.max(0, xp - (STEPS.at(-1) ?? 0));
export const starsOf = (xp: number): number => Math.floor(beyond(xp) / STAR);
/** Chemin vers la prochaine étoile, de 0 à 1. */
export const starShare = (xp: number): number => (beyond(xp) % STAR) / STAR;
/** Étoiles gagnées et pas encore choisies. */
export const freeStars = ({ xp, picks }: Hopeful): number => Math.max(0, starsOf(xp) - PICKS.reduce((sum, key) => sum + picks[key], 0));
export const canPick = (save: Hopeful, pick: Pick): boolean => freeStars(save) > 0 && (pick !== "heart" || save.picks.heart < HEARTS_MAX);
export const pickStar = (save: Save, pick: Pick): Save => (canPick(save, pick) ? { ...save, picks: { ...save.picks, [pick]: save.picks[pick] + 1 } } : save);
/** Bonus relus depuis l'appareil. */
export function picksIn(raw: unknown): Picks {
  const picks = { ...NO_PICKS, ...(typeof raw === "object" ? raw : {}) };
  return PICKS.every((key) => Number.isInteger(picks[key]) && picks[key] >= 0) ? { heart: Math.min(HEARTS_MAX, picks.heart), power: picks.power, purse: picks.purse } : NO_PICKS;
}
