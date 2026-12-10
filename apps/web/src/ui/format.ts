import { formatMoney, pointsToCents } from "@objectif-enfant/core";
import type { Family } from "../data/types";

export const DAYS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];

export const pointsValue = (points: number, f: Family): string => formatMoney(pointsToCents(points, f.centsPerPoint), f.currency);
export const money = (cents: number, f: Family): string => formatMoney(cents, f.currency);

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
