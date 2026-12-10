/** Calendrier des validations (chaque semaine ou chaque jour), dans le fuseau de la famille. */

const DAY_MS = 86_400_000;

interface LocalParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
  readonly dow: number;
}

const WEEKDAYS: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

function localParts(utcMs: number, timeZone: string): LocalParts {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
  });
  const map: Record<string, string> = {};
  for (const part of fmt.formatToParts(new Date(utcMs))) map[part.type] = part.value;
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: Number(map.hour),
    minute: Number(map.minute),
    dow: WEEKDAYS[map.weekday ?? "Sun"] ?? 0,
  };
}

/** Décalage (ms) du fuseau à un instant donné. */
function offsetAt(utcMs: number, timeZone: string): number {
  const p = localParts(utcMs, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  return asUtc - Math.floor(utcMs / 60_000) * 60_000;
}

/** Convertit une heure murale locale en instant UTC. */
function zonedToUtc(year: number, month: number, day: number, hour: number, timeZone: string): number {
  const guess = Date.UTC(year, month - 1, day, hour);
  const first = guess - offsetAt(guess, timeZone);
  return guess - offsetAt(first, timeZone);
}

/** Prochaine validation strictement après `nowMs` : un des jours `days` (0 = dimanche … 6 = samedi), à `hour` heure locale. */
export function nextSettleAt(nowMs: number, timeZone: string, days: readonly number[], hour: number): number {
  const today = localParts(nowMs, timeZone);
  for (let ahead = 0; ahead <= 7; ahead++) {
    if (!days.includes((today.dow + ahead) % 7)) continue;
    const base = new Date(Date.UTC(today.year, today.month - 1, today.day) + ahead * DAY_MS);
    const at = zonedToUtc(base.getUTCFullYear(), base.getUTCMonth() + 1, base.getUTCDate(), hour, timeZone);
    if (at > nowMs) return at;
  }
  throw new Error("nextSettleAt: aucun jour de validation");
}

/** Dernière échéance au plus tard à `nowMs` : un des jours `days` (0 = dimanche … 6 = samedi), à `hour` heure locale. */
export function lastSettleAt(nowMs: number, timeZone: string, days: readonly number[], hour: number): number {
  const today = localParts(nowMs, timeZone);
  for (let back = 0; back <= 7; back++) {
    if (!days.includes((today.dow + 7 - back) % 7)) continue;
    const base = new Date(Date.UTC(today.year, today.month - 1, today.day) - back * DAY_MS);
    const at = zonedToUtc(base.getUTCFullYear(), base.getUTCMonth() + 1, base.getUTCDate(), hour, timeZone);
    if (at <= nowMs) return at;
  }
  throw new Error("lastSettleAt: aucun jour de validation");
}

/** Calendrier des validations d'une famille : fuseau, jours (0 = dimanche … 6 = samedi) et heure locale. */
export interface SettleCalendar {
  readonly timeZone: string;
  readonly days: readonly number[];
  readonly hour: number;
}

/**
 * Vrai si la période ouverte a déjà été validée en avance : elle ne vise plus la prochaine échéance mais une suivante.
 * Une validation manuelle n'est alors plus possible avant que l'échéance sautée soit passée (pas de double gain).
 */
export function validatedEarly(periodEndAt: number, nowMs: number, calendar: SettleCalendar): boolean {
  return periodEndAt > nextSettleAt(nowMs, calendar.timeZone, calendar.days, calendar.hour);
}
