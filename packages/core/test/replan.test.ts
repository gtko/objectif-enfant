import { describe, expect, it } from "vitest";
import { HALF_DAY_MS, movedDeadline, NIGHT_UNTIL_HOUR, settlesAtNight } from "../src/replan";
import { nextSettleAt } from "../src/schedule";

const PARIS = "Europe/Paris";
const ALL = [0, 1, 2, 3, 4, 5, 6];
const at = (iso: string): number => Date.parse(iso);
const cal = (hour: number, days: number[] = ALL) => ({ timeZone: PARIS, days, hour });

describe("movedDeadline", () => {
  it("21 h → 1 h : la journée de dimanche se ferme lundi à 1 h du matin", () => {
    // dimanche 13 décembre 2026 à 21 h à Paris = 20 h UTC ; lundi 14 à 1 h à Paris = minuit UTC
    expect(movedDeadline(at("2026-12-13T20:00:00Z"), cal(1))).toBe(at("2026-12-14T00:00:00Z"));
  });
  it("1 h → 21 h : la journée qui se fermait lundi à 1 h se ferme dimanche à 21 h", () => {
    expect(movedDeadline(at("2026-12-14T00:00:00Z"), cal(21))).toBe(at("2026-12-13T20:00:00Z"));
  });
  it("décale d'une heure dans la même soirée, dans les deux sens", () => {
    expect(movedDeadline(at("2026-12-13T19:00:00Z"), cal(21))).toBe(at("2026-12-13T20:00:00Z"));
    expect(movedDeadline(at("2026-12-13T20:00:00Z"), cal(20))).toBe(at("2026-12-13T19:00:00Z"));
  });
  it("ne bouge pas quand l'heure n'a pas changé", () => {
    const end = at("2026-12-13T20:00:00Z");
    expect(movedDeadline(end, cal(21))).toBe(end);
  });
  it("garde la journée visée par une période validée en avance", () => {
    // validée samedi avant l'heure : elle visait dimanche 21 h, elle vise maintenant la nuit de dimanche à lundi
    expect(movedDeadline(at("2026-12-13T20:00:00Z"), cal(1))).toBe(nextSettleAt(at("2026-12-13T20:00:00Z"), PARIS, ALL, 1));
  });
  it("au rythme d'une semaine, reste sur le jour du bilan", () => {
    // vendredi 18 décembre à 18 h → 20 h
    expect(movedDeadline(at("2026-12-18T17:00:00Z"), cal(20, [5]))).toBe(at("2026-12-18T19:00:00Z"));
  });
  it("cherche à partir d'une demi-journée avant l'ancienne échéance, pas plus tôt ni plus tard", () => {
    expect(HALF_DAY_MS).toBe(12 * 3_600_000);
    // 21 h → 9 h : 9 h dimanche est exactement une demi-journée avant, c'est donc lundi 9 h
    expect(movedDeadline(at("2026-12-13T20:00:00Z"), cal(9))).toBe(at("2026-12-14T08:00:00Z"));
    // 21 h → 10 h : dimanche 10 h est à moins d'une demi-journée
    expect(movedDeadline(at("2026-12-13T20:00:00Z"), cal(10))).toBe(at("2026-12-13T09:00:00Z"));
  });
});

describe("settlesAtNight", () => {
  it("dit « nuit » de minuit à 5 h, « soir » sinon", () => {
    expect(NIGHT_UNTIL_HOUR).toBe(6);
    expect([0, 1, 5].map(settlesAtNight)).toEqual([true, true, true]);
    expect([6, 12, 21, 23].map(settlesAtNight)).toEqual([false, false, false, false]);
  });
});
