import { describe, expect, it } from "vitest";
import { countStreak, isGoodPeriod, jokers, MAX_STREAK_BONUS, MIN_PRESENT, MIN_STREAK_DAYS, streakAlive, streakAvailable, streakEarned } from "../src/streaks";

const day = (earned: number, max = 10) => ({ earned, max });
const days = (...earned: number[]) => earned.map((e) => day(e));
const PAUSE = day(0, 0);

describe("séries souples", () => {
  it("n'existent que si les points se valident au moins 5 jours par semaine", () => {
    expect(MIN_STREAK_DAYS).toBe(5);
    expect(MAX_STREAK_BONUS).toBe(50);
    expect(streakAvailable([0, 1, 2, 3, 4, 5, 6])).toBe(true);
    expect(streakAvailable([1, 2, 3, 4, 5])).toBe(true);
    expect(streakAvailable([1, 2, 3, 4])).toBe(false);
    expect(streakAvailable([5])).toBe(false);
    expect(streakAvailable([])).toBe(false);
    expect(streakAvailable([1, 1, 2, 2, 3])).toBe(false);
  });

  it("une bonne période garde au moins 80 % des points", () => {
    expect(isGoodPeriod(10, 10)).toBe(true);
    expect(isGoodPeriod(8, 10)).toBe(true);
    expect(isGoodPeriod(7, 10)).toBe(false);
    expect(isGoodPeriod(0, 0)).toBe(false);
    expect(isGoodPeriod(4, 5)).toBe(true);
    expect(isGoodPeriod(3, 5)).toBe(false);
    // 80 % de 7 = 5,6 : il faut 6 points
    expect(isGoodPeriod(6, 7)).toBe(true);
    expect(isGoodPeriod(5, 7)).toBe(false);
    expect(isGoodPeriod(40, 50)).toBe(true);
    expect(isGoodPeriod(39, 50)).toBe(false);
  });

  it("donne 2 jokers pour 7 périodes, au prorata en dessous", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 14].map(jokers)).toEqual([0, 0, 0, 0, 1, 1, 1, 2, 4]);
    expect(jokers(-2)).toBe(0);
  });

  it("compte les bonnes périodes et ignore les pauses", () => {
    expect(countStreak(days(10, 8, 7, 0))).toEqual({ present: 4, good: 2, missed: 2 });
    expect(countStreak([day(10), PAUSE, PAUSE, day(3)])).toEqual({ present: 2, good: 1, missed: 1 });
    expect(countStreak([])).toEqual({ present: 0, good: 0, missed: 0 });
  });

  it("réussit la série avec 5 bonnes journées sur 7", () => {
    expect(MIN_PRESENT).toBe(3);
    expect(streakEarned(days(10, 10, 10, 10, 10, 10, 10))).toBe(true);
    expect(streakEarned(days(10, 2, 9, 8, 0, 10, 8))).toBe(true);
    expect(streakEarned(days(10, 2, 9, 7, 0, 10, 8))).toBe(false);
  });

  it("adapte la règle à l'enfant qui n'est pas là tous les jours", () => {
    // présent 4 jours : un joker
    expect(streakEarned([day(10), day(9), day(0), day(8), PAUSE, PAUSE, PAUSE])).toBe(true);
    expect(streakEarned([day(10), day(2), day(0), day(8), PAUSE, PAUSE, PAUSE])).toBe(false);
    // présent 3 jours : aucun joker
    expect(streakEarned([day(10), day(9), day(8), PAUSE])).toBe(true);
    expect(streakEarned([day(10), day(9), day(7), PAUSE])).toBe(false);
    // présent moins de 3 jours : pas de série
    expect(streakEarned([day(10), day(10), PAUSE, PAUSE])).toBe(false);
    expect(streakEarned([])).toBe(false);
  });

  it("dit en cours de semaine si la série est encore jouable", () => {
    expect(streakAlive([], 7)).toBe(true);
    expect(streakAlive(days(10, 0, 0), 7)).toBe(true);
    expect(streakAlive(days(10, 0, 0, 0), 7)).toBe(false);
    expect(streakAlive(days(0, 10), 5)).toBe(true);
    expect(streakAlive(days(0, 0), 5)).toBe(false);
  });
});
