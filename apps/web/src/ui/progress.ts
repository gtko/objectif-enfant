import { badgesFor, levelFor, type Progress } from "@objectif-enfant/core";
import type { PointEvent } from "../data/types";
import { artValue } from "./art";
import { gainText } from "./format";

/** Noms des niveaux, du premier au dixième ; au-delà, l'enfant reste « Légende » et son numéro continue de monter. */
export const LEVEL_NAMES: readonly string[] = [
  "Petite étoile", "Étoile filante", "Étoile brillante", "Comète", "Fusée", "Planète", "Soleil", "Galaxie", "Supernova", "Légende",
];

export const levelName = (level: number): string => LEVEL_NAMES[Math.min(Math.max(level, 1), LEVEL_NAMES.length) - 1] as string;

export interface LevelView {
  level: number;
  name: string;
  xp: number;
  /** XP gagnée depuis le début du niveau, et XP que ce niveau demande en tout. */
  into: number;
  span: number;
  /** XP qu'il reste avant le niveau suivant. */
  left: number;
}

export function levelView(progress: Pick<Progress, "xp">): LevelView {
  const xp = Math.max(0, progress.xp);
  const l = levelFor(xp);
  return { level: l.level, name: levelName(l.level), xp, into: xp - l.floor, span: l.next - l.floor, left: l.next - xp };
}

/** « Niveau 3 · Étoile brillante ». */
export const levelLabel = (progress: Pick<Progress, "xp">): string => {
  const v = levelView(progress);
  return `Niveau ${v.level} · ${v.name}`;
};

interface BadgeWords { title: (period: string) => string; how: (period: string) => string; art: string }

const BADGE_WORDS: Readonly<Record<string, BadgeWords>> = {
  "xp-1": { title: () => "Premiers points", how: () => "Gagne tes premiers points", art: "bh-star" },
  "gold-1": { title: (p) => `${p.charAt(0).toUpperCase()}${p.slice(1)} en or`, how: (p) => `Garde tous tes points pendant une ${p}`, art: "mascot-cheer" },
  "heart-1": { title: () => "Coup de cœur", how: () => "Reçois un coup de cœur de tes parents", art: "bh-heart" },
  "xp-100": { title: () => "100 points", how: () => "Gagne 100 points en tout", art: "coin" },
  "gold-5": { title: (p) => `5 ${p}s en or`, how: (p) => `Réussis 5 ${p}s avec tous tes points`, art: "bh-thumb" },
  "heart-5": { title: () => "Grand cœur", how: () => "Reçois 5 coups de cœur", art: "bh-hands" },
  "streak-1": { title: () => "Belle série", how: () => "Réussis une série : 5 bonnes journées sur 7", art: "bh-clock" },
  "xp-500": { title: () => "500 points", how: () => "Gagne 500 points en tout", art: "mascot-coins" },
  "gold-20": { title: (p) => `20 ${p}s en or`, how: (p) => `Réussis 20 ${p}s avec tous tes points`, art: "mascot-wave" },
  "streak-4": { title: () => "4 belles séries", how: () => "Réussis 4 séries de la semaine", art: "rw-cake" },
  "xp-1000": { title: () => "1 000 points", how: () => "Gagne 1 000 points en tout", art: "mascot-gift" },
};

export interface BadgeView { key: string; title: string; how: string; art: string; earned: boolean; value: number; goal: number }

/** Badges de l'enfant avec leurs mots ; `period` vaut « journée » ou « semaine » selon le rythme de la famille. */
export function badgeViews(progress: Progress, period: string): BadgeView[] {
  return badgesFor(progress).flatMap((b) => {
    const words = BADGE_WORDS[b.key];
    return words ? [{ key: b.key, title: words.title(period), how: words.how(period), art: artValue(words.art), earned: b.earned, value: b.value, goal: b.goal }] : [];
  });
}

/** Clés des badges déjà gagnés. */
export const earnedKeys = (progress: Progress): string[] => badgesFor(progress).filter((b) => b.earned).map((b) => b.key);

/** Ce que la tablette a déjà fêté : cagnotte, niveau et badges. */
export interface Seen { wallet: number; level: number; badges: readonly string[] }

export const seenNow = (wallet: number, progress: Progress): Seen => ({ wallet, level: levelFor(progress.xp).level, badges: earnedKeys(progress) });

/**
 * Bonne nouvelle à annoncer à l'enfant depuis sa dernière visite : points arrivés dans la cagnotte, niveau gagné,
 * nouveaux badges. null s'il n'y a rien de neuf.
 */
export function kidNews(seen: Seen, now: { wallet: number; progress: Progress; events: readonly PointEvent[]; period: string }): string | null {
  const parts: string[] = [];
  if (now.wallet > seen.wallet) parts.push(gainText(now.wallet - seen.wallet, now.events));
  const level = levelView(now.progress);
  if (level.level > seen.level) parts.push(`Niveau ${level.level} : tu deviens ${level.name} !`);
  const fresh = badgeViews(now.progress, now.period).filter((b) => b.earned && !seen.badges.includes(b.key)).map((b) => b.title);
  if (fresh.length > 0) parts.push(`${fresh.length > 1 ? "Nouveaux badges" : "Nouveau badge"} : ${fresh.join(", ")}`);
  return parts.length > 0 ? parts.join(" ") : null;
}
