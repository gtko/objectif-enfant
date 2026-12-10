import { boostedCost, daysLeft, formatMoney, interestDay, isDaily, lastSettleAt, lockedUntil, pointsPerWeek, pointsToCents, SHOP_TIERS, shopTier, streakAvailable, tierLimits, timeToAfford, weeklyInterest, type ShopTier, type Wait } from "@objectif-enfant/core";
import type { Child, Family, PointEvent, Redemption, Reward } from "../data/types";

export const DAYS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];

export const pointsValue = (points: number, f: Family): string => formatMoney(pointsToCents(points, f.centsPerPoint), f.currency);
export const money = (cents: number, f: Family): string => formatMoney(cents, f.currency);

/** Mots à employer selon le rythme de la famille : un bilan par semaine, ou une validation chaque soir. */
export interface RhythmWords {
  daily: boolean;
  /** « semaine » ou « journée » */
  period: string;
  /** « cette semaine » ou « aujourd'hui » */
  now: string;
  /** « Chaque semaine » ou « Chaque jour » */
  each: string;
  /** « par semaine » ou « par jour » */
  per: string;
  /** « La semaine dernière » ou « La dernière fois » */
  last: string;
}
const WEEKLY: RhythmWords = { daily: false, period: "semaine", now: "cette semaine", each: "Chaque semaine", per: "par semaine", last: "La semaine dernière" };
const DAILY: RhythmWords = { daily: true, period: "journée", now: "aujourd'hui", each: "Chaque jour", per: "par jour", last: "La dernière fois" };
export const rhythmWords = (f: Pick<Family, "settleDays">): RhythmWords => (isDaily(f.settleDays) ? DAILY : WEEKLY);

export const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** Attente avant de pouvoir s'offrir une récompense de `cost` points, selon le rythme de la famille. */
export const afford = (cost: number, wallet: number, f: Pick<Family, "periodPoints" | "settleDays">): Wait =>
  timeToAfford(cost, wallet, { periodPoints: f.periodPoints, settleDays: f.settleDays });

/** « 4 jours », « 3 semaines ». */
export const waitCount = (wait: Wait): string => plural(wait.count, wait.unit === "day" ? "jour" : "semaine");

/** « 4 jours parfaits », « 3 semaines parfaites ». */
export function waitText(wait: Wait): string {
  return `${waitCount(wait)} ${wait.unit === "day" ? "parfait" : "parfaite"}${wait.count > 1 ? "s" : ""}`;
}

/** Prix payé par l'enfant pour une récompense, coup de pouce des parents déduit. */
export const priceOf = (r: Pick<Reward, "costPoints" | "boostPercent">): number => boostedCost(r.costPoints, r.boostPercent);

/** « dimanche à 20 h » : le moment de la semaine où les intérêts sont versés. */
export const interestWhen = (f: Pick<Family, "settleDays" | "settleHour">): string => `${DAYS[interestDay(f.settleDays)]} à ${f.settleHour} h`;

/** Intérêts qu'une cagnotte de `wallet` points rapporte en une semaine sans achat. */
export const interestOn = (wallet: number, f: Pick<Family, "interestPercent" | "periodPoints" | "settleDays">): number =>
  weeklyInterest(wallet, f.interestPercent, pointsPerWeek(f));

/** Vrai si l'enfant a fait un achat (non annulé) depuis le dernier versement d'intérêts : il n'en touchera pas cette semaine. */
export function boughtThisWeek(redemptions: readonly Redemption[], f: Family, now: number = Date.now()): boolean {
  const since = lastSettleAt(now, f.timezone, [interestDay(f.settleDays)], f.settleHour);
  return redemptions.some((r) => r.status !== "cancelled" && r.createdAt > since);
}

/** Phrase d'encouragement à épargner pour l'enfant, ou null si la famille n'a pas activé les intérêts. */
export function savingsTip(home: { family: Family; child: Pick<Child, "wallet">; redemptions: readonly Redemption[] }, now: number = Date.now()): string | null {
  const { family, child } = home;
  if (family.interestPercent <= 0) return null;
  const when = interestWhen(family);
  if (boughtThisWeek(home.redemptions, family, now)) {
    return `Tu as fait un achat cette semaine : pas d'intérêts ${when}. Garde ta cagnotte la semaine prochaine pour la faire grossir !`;
  }
  const gain = interestOn(child.wallet, family);
  if (gain > 0) return `Si tu n'achètes rien d'ici ${when}, ta cagnotte gagne au moins ${plural(gain, "point")} d'intérêts.`;
  return `Garde tes points : chaque ${when}, ta cagnotte grossit de ${family.interestPercent} % si tu n'as rien acheté.`;
}

export function plural(n: number, word: string): string {
  return `${n} ${word}${Math.abs(n) > 1 ? "s" : ""}`;
}

export function relativeTime(ts: number, now: number = Date.now()): string {
  const diff = Math.round((now - ts) / 60_000);
  if (diff < 1) return "à l'instant";
  if (diff < 60) return `il y a ${diff} min`;
  const d = new Date(ts);
  const sameDay = new Date(now).toDateString() === d.toDateString();
  const time = d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  if (sameDay) return `aujourd'hui à ${time}`;
  return `${d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "short" })} à ${time}`;
}

export function countdown(endAt: number, now: number = Date.now()): string {
  const ms = Math.max(0, endAt - now);
  const days = Math.floor(ms / 86_400_000);
  const hours = Math.floor((ms % 86_400_000) / 3_600_000);
  if (days > 0) return `${plural(days, "jour")} et ${plural(hours, "heure")}`;
  const min = Math.floor((ms % 3_600_000) / 60_000);
  return hours > 0 ? `${plural(hours, "heure")} et ${min} min` : `${min} min`;
}

/** Illustration des coups de cœur dans le journal (la même que celle écrite par l'API). */
export const SURPRISE_ART = "i:bh-heart";

/** Message de la tablette quand la cagnotte a grossi : un coup de cœur des parents s'annonce avec sa raison. */
export function gainText(gain: number, events: readonly Pick<PointEvent, "emoji" | "label" | "delta" | "undone">[]): string {
  const last = events.find((e) => !e.undone);
  if (last && last.emoji === SURPRISE_ART && last.delta === gain) return `${last.label} ! +${plural(gain, "point")} surprise dans ta cagnotte`;
  return `+${gain} points dans ta cagnotte !`;
}

const LIMITS: Readonly<Record<number, string>> = { 1: "1 fois par jour", 7: "1 fois par semaine", 14: "1 fois toutes les 2 semaines", 30: "1 fois par mois" };

/** « 1 fois par semaine » : la limite d'achat d'une récompense, en clair. */
export const limitLabel = (cooldownDays: number): string => LIMITS[cooldownDays] ?? `1 fois tous les ${cooldownDays} jours`;

/** Moment où l'enfant pourra reprendre une récompense limitée, ou null si elle est disponible (un achat annulé ne compte pas). */
export function rewardLock(reward: Pick<Reward, "id" | "cooldownDays">, redemptions: readonly Redemption[], now: number = Date.now()): number | null {
  const bought = redemptions.filter((r) => r.rewardId === reward.id && r.status !== "cancelled").map((r) => r.createdAt);
  return lockedUntil(bought.length > 0 ? Math.max(...bought) : null, reward.cooldownDays, now);
}

/** « dans 3 jours » ou, le dernier jour, « dans 5 heures et 12 min » : l'attente avant de reprendre une récompense limitée. */
export function comeBack(until: number, now: number = Date.now()): string {
  return `dans ${until - now >= 86_400_000 ? plural(daysLeft(until, now), "jour") : countdown(until, now)}`;
}

/** Nom et durée de chaque vitesse de la boutique, comme l'enfant les lit. */
export const TIER_WORDS: Readonly<Record<ShopTier, { title: string; hint: string }>> = {
  quick: { title: "Petits plaisirs", hint: "en 1 à 3 jours" },
  medium: { title: "Ça vaut le coup d'attendre", hint: "en 1 à 2 semaines" },
  big: { title: "Mes grands projets", hint: "plus de 2 semaines" },
};

type Priced = Pick<Reward, "costPoints" | "boostPercent">;
type Rhythmed = Pick<Family, "periodPoints" | "settleDays">;

/** Récompenses rangées par vitesse, de la plus rapide à la plus longue ; une vitesse vide n'apparaît pas. */
export function byTier<R extends Priced>(rewards: readonly R[], f: Rhythmed): Array<{ tier: ShopTier; rewards: R[] }> {
  const week = pointsPerWeek(f);
  return SHOP_TIERS.map((tier) => ({ tier, rewards: rewards.filter((r) => shopTier(priceOf(r), week) === tier) })).filter((g) => g.rewards.length > 0);
}

/** Conseil au parent quand une des trois vitesses manque dans la boutique visible ; null si elles y sont toutes (ou si la boutique est vide). */
export function shopAdvice(rewards: readonly (Priced & Pick<Reward, "active">)[], f: Rhythmed): string | null {
  const shown = rewards.filter((r) => r.active);
  if (shown.length === 0) return null;
  const present = new Set(byTier(shown, f).map((g) => g.tier));
  const limits = tierLimits(pointsPerWeek(f));
  if (!present.has("quick")) return `Il manque un petit plaisir à ${limits.quick} pts ou moins, gagné en 3 jours : c'est lui qui garde la motivation au quotidien.`;
  if (!present.has("medium")) return `Il manque une récompense entre ${limits.quick + 1} et ${limits.medium} pts, à gagner en une ou deux semaines.`;
  if (!present.has("big")) return `Il manque un grand projet à plus de ${limits.medium} pts, pour apprendre à épargner.`;
  return null;
}

/** Sous la tirelire de l'objectif épinglé : ce qu'il reste à gagner, ou la bonne nouvelle. */
export function goalText(price: number, wallet: number, f: Rhythmed): string {
  if (wallet >= price) return "Ça y est, tu peux l'avoir !";
  return `encore ${price - wallet} pts, environ ${waitCount(afford(price, wallet, f))}`;
}

/** Les séries n'ont de sens que si les points se valident au moins 5 jours par semaine. */
export const streakReady = (f: Pick<Family, "settleDays">): boolean => streakAvailable(f.settleDays);

/** Ce que la tablette dit de la série de la semaine : jours réussis, bonus à la clé, ou série à retenter. */
export function streakText(streak: { bonus: number; days: readonly boolean[]; alive: boolean }, when: string): string {
  const good = streak.days.filter(Boolean).length;
  const prize = `${plural(streak.bonus, "point")} bonus ${when}`;
  if (!streak.alive) return `Série manquée cette semaine. Une nouvelle série repart ${when} !`;
  if (good === 0) return `Réussis 5 journées sur 7 cette semaine pour gagner ${prize}.`;
  return `${good} ${good > 1 ? "bonnes journées" : "bonne journée"} cette semaine. Garde le rythme : ${prize} !`;
}

/* ---------- Cagnotte commune (projet de famille) ---------- */

/** Montants proposés à l'enfant pour participer : jamais plus que sa cagnotte ni que ce qui manque, avec « tout ce qu'il faut » en dernier. */
export function giftChoices(wallet: number, left: number): number[] {
  const most = Math.max(0, Math.min(wallet, left));
  return [...new Set([...[1, 5, 10, 20, 50].filter((n) => n <= most), most])].filter((n) => n > 0);
}

/** « +2 points pour la cagnotte chaque journée réussie par tous les enfants » : le bonus d'équipe, selon le rythme. */
export function teamText(bonus: number, period: string): string {
  return `+${plural(bonus, "point")} chaque ${period} réussie par tous les enfants`;
}

/** Où en est le projet : « Encore 40 points et c'est gagné ! » ou la victoire. */
export function potStatus(pot: { saved: number; target: number; status: string }): string {
  if (pot.status === "reached") return "Objectif atteint, bravo à tous !";
  const left = Math.max(0, pot.target - pot.saved);
  return pot.saved === 0 ? `${plural(left, "point")} à réunir ensemble` : `Encore ${plural(left, "point")} et c'est gagné !`;
}
