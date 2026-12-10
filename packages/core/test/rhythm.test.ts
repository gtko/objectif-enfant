import { describe, expect, it } from "vitest";
import { ALL_DAYS, MAX_DAYS_SHOWN, daysToMask, isDaily, maskToDays, normalizeDays, pointsPerWeek, timeToAfford } from "../src/rhythm";

const daily = { periodPoints: 10, settleDays: ALL_DAYS };
const weekly = { periodPoints: 50, settleDays: [5] };
const schoolDays = { periodPoints: 10, settleDays: [1, 2, 3, 4, 5] };

describe("jours de validation", () => {
  it("trie, dédoublonne et écarte les jours invalides", () => {
    expect(normalizeDays([5, 1, 5, 7, -1, 2.5, 0])).toEqual([0, 1, 5]);
    expect(normalizeDays([])).toEqual([]);
  });
  it("se range dans un masque de bits et en ressort", () => {
    expect(daysToMask([5])).toBe(32);
    expect(daysToMask(ALL_DAYS)).toBe(127);
    expect(daysToMask([1, 2, 3, 4, 5])).toBe(62);
    expect(daysToMask([0, 0, 9])).toBe(1);
    expect(maskToDays(32)).toEqual([5]);
    expect(maskToDays(127)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(maskToDays(0)).toEqual([]);
    expect(maskToDays(128)).toEqual([]);
  });
});

describe("rythme", () => {
  it("est quotidien dès deux validations par semaine", () => {
    expect(isDaily([5])).toBe(false);
    expect(isDaily([5, 5])).toBe(false);
    expect(isDaily([])).toBe(false);
    expect(isDaily([2, 5])).toBe(true);
    expect(isDaily(ALL_DAYS)).toBe(true);
  });
  it("10 points par jour font 70 points par semaine, 50 du lundi au vendredi", () => {
    expect(pointsPerWeek(daily)).toBe(70);
    expect(pointsPerWeek(schoolDays)).toBe(50);
    expect(pointsPerWeek(weekly)).toBe(50);
    expect(pointsPerWeek({ periodPoints: 10, settleDays: [5, 5] })).toBe(10);
  });
});

describe("attente avant une récompense", () => {
  it("en semaines pour un rythme hebdomadaire", () => {
    expect(timeToAfford(200, 0, weekly)).toEqual({ count: 4, unit: "week" });
    expect(timeToAfford(200, 250, weekly)).toEqual({ count: 0, unit: "week" });
  });
  it("en jours tant que ça tient en deux semaines", () => {
    expect(timeToAfford(60, 25, daily)).toEqual({ count: 4, unit: "day" });
    expect(timeToAfford(60, 60, daily)).toEqual({ count: 0, unit: "day" });
    expect(timeToAfford(MAX_DAYS_SHOWN * 10, 0, daily)).toEqual({ count: 14, unit: "day" });
  });
  it("en semaines au-delà : 800 Robux à 200 points, c'est 3 semaines à 70 points", () => {
    expect(timeToAfford(MAX_DAYS_SHOWN * 10 + 1, 0, daily)).toEqual({ count: 3, unit: "week" });
    expect(timeToAfford(200, 0, daily)).toEqual({ count: 3, unit: "week" });
    expect(timeToAfford(200, 0, schoolDays)).toEqual({ count: 4, unit: "week" });
  });
});
