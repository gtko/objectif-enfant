import { formatMoney, isDaily, pointsToCents, timeToAfford, type Wait } from "@objectif-enfant/core";
import type { Family } from "../data/types";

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
