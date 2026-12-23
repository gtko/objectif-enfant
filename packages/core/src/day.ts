/**
 * La journée vécue : une journée est ce que le parent valide, pas ce que dit l'horloge. Une validation faite dans la nuit,
 * avant le matin, compte pour la veille ; le soir suivant, la nouvelle journée se valide normalement.
 */
import { NIGHT_UNTIL_HOUR } from "./replan";
import { ALL_DAYS } from "./rhythm";
import { lastSettleAt, nextSettleAt, validatedEarly, type SettleCalendar } from "./schedule";

const NOON = 12;
const HOUR_MS = 3_600_000;

/** Heure où commence une journée vécue : 6 h, ou l'heure de la validation automatique quand elle tombe le matin (elle ferme alors la veille). */
export const morningHour = (settleHour: number): number => (settleHour >= NIGHT_UNTIL_HOUR && settleHour < NOON ? settleHour : NIGHT_UNTIL_HOUR);

/** Début (compris) et fin (non comprise) de la journée vécue à `nowMs` : à 1 h 30, c'est encore celle de la veille. */
export function livedDay(nowMs: number, calendar: SettleCalendar): { start: number; end: number } {
  const hour = morningHour(calendar.hour);
  return { start: lastSettleAt(nowMs, calendar.timeZone, ALL_DAYS, hour), end: nextSettleAt(nowMs, calendar.timeZone, ALL_DAYS, hour) };
}

/** Échéances de la période ouverte et de la dernière période validée (null s'il n'y en a pas encore). */
export interface PeriodEnds {
  readonly open: number;
  readonly last: number | null;
}

/**
 * Vrai si la journée vécue est déjà validée, par un parent ou toute seule : la période ouverte est celle du lendemain.
 * Rien à valider avant le matin (pas de double gain), mais la journée peut être rouverte.
 */
export function dayClosed(ends: PeriodEnds, nowMs: number, calendar: SettleCalendar): boolean {
  const day = livedDay(nowMs, calendar);
  const limit = Math.max(day.end, nextSettleAt(day.start, calendar.timeZone, calendar.days, calendar.hour));
  if (ends.open <= limit) return false;
  if (validatedEarly(ends.open, nowMs, calendar)) return true;
  return ends.last !== null && ends.last > day.start && ends.last <= limit;
}

/** Fin d'une journée rouverte : son échéance prévue s'il reste plus d'une heure, sinon le matin, où elle se referme toute seule. */
export function reopenedDeadline(endAt: number, nowMs: number, calendar: SettleCalendar): number {
  return endAt > nowMs + HOUR_MS ? endAt : livedDay(nowMs, calendar).end;
}
