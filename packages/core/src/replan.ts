/** Changement de l'heure de validation : la période en cours garde sa journée et se termine à la nouvelle heure. */
import { nextSettleAt, type SettleCalendar } from "./schedule";

/** Une échéance du soir et celle de la nuit qui suit ferment la même journée : elles sont à moins d'une demi-journée l'une de l'autre. */
export const HALF_DAY_MS = 43_200_000;

/** Avant cette heure, la validation tombe dans la nuit : elle ferme la journée de la veille. */
export const NIGHT_UNTIL_HOUR = 6;

/**
 * Nouvelle échéance d'une période ouverte quand l'heure (ou le fuseau) de validation change sans changer de rythme :
 * la première échéance du nouveau calendrier après « ancienne échéance moins une demi-journée ».
 * 21 h → 1 h : la journée qui se fermait dimanche à 21 h se ferme lundi à 1 h. 1 h → 21 h : celle de lundi 1 h se ferme dimanche à 21 h.
 * Sans changement, l'échéance reste la même. Le résultat peut être déjà passé (la nouvelle heure est plus tôt que maintenant) :
 * la période est alors validée au prochain passage du cron.
 */
export function movedDeadline(endAt: number, calendar: SettleCalendar): number {
  return nextSettleAt(endAt - HALF_DAY_MS, calendar.timeZone, calendar.days, calendar.hour);
}

/** Vrai si la validation automatique tombe dans la nuit (0 h à 5 h) : on dit alors « chaque nuit » et non « chaque soir ». */
export const settlesAtNight = (hour: number): boolean => hour < NIGHT_UNTIL_HOUR;
