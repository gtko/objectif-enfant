import { describe, expect, it } from "vitest";
import { BADGES, badgesFor, isPerfect, LEVEL_STEP, LEVEL_XP, levelFloor, levelFor, xpGain } from "../src/levels";

describe("niveaux", () => {
  it("part du niveau 1 et monte à chaque seuil", () => {
    expect(levelFor(0)).toEqual({ level: 1, floor: 0, next: 25 });
    expect(levelFor(24)).toEqual({ level: 1, floor: 0, next: 25 });
    expect(levelFor(25)).toEqual({ level: 2, floor: 25, next: 60 });
    expect(levelFor(59)).toEqual({ level: 2, floor: 25, next: 60 });
    expect(levelFor(60)).toEqual({ level: 3, floor: 60, next: 120 });
    expect(levelFor(899)).toEqual({ level: 8, floor: 650, next: 900 });
    expect(levelFor(1200)).toEqual({ level: 10, floor: 1200, next: 1600 });
  });
  it("continue après le dernier seuil, un niveau tous les 400 XP", () => {
    expect(LEVEL_XP).toHaveLength(10);
    expect(LEVEL_STEP).toBe(400);
    expect(levelFor(1599)).toEqual({ level: 10, floor: 1200, next: 1600 });
    expect(levelFor(1600)).toEqual({ level: 11, floor: 1600, next: 2000 });
    expect(levelFor(5000).level).toBe(19);
  });
  it("traite une XP négative comme zéro", () => {
    expect(levelFor(-50)).toEqual({ level: 1, floor: 0, next: 25 });
  });
  it("donne le seuil de chaque niveau", () => {
    expect(levelFloor(1)).toBe(0);
    expect(levelFloor(2)).toBe(25);
    expect(levelFloor(10)).toBe(1200);
    expect(levelFloor(11)).toBe(1600);
    expect(levelFloor(12)).toBe(2000);
    expect(levelFloor(0)).toBe(0);
    expect(levelFloor(-3)).toBe(0);
    expect(levelFloor(2.9)).toBe(25);
  });
});

describe("xpGain / isPerfect", () => {
  it("un point gagné = une XP, jamais négative ni fractionnaire", () => {
    expect(xpGain(10)).toBe(10);
    expect(xpGain(0)).toBe(0);
    expect(xpGain(-4)).toBe(0);
    expect(xpGain(2.7)).toBe(2);
  });
  it("une période est en or seulement si tous les points sont gardés", () => {
    expect(isPerfect(10, 10)).toBe(true);
    expect(isPerfect(11, 10)).toBe(true);
    expect(isPerfect(9, 10)).toBe(false);
    expect(isPerfect(0, 0)).toBe(false);
    expect(isPerfect(0, 10)).toBe(false);
  });
});

describe("badges", () => {
  const state = (xp: number, perfectPeriods: number, hearts: number, streaks = 0) =>
    Object.fromEntries(badgesFor({ xp, perfectPeriods, hearts, streaks }).map((b) => [b.key, b.earned ? "ok" : `${b.value}/${b.goal}`]));
  it("liste onze badges dans l'ordre d'affichage", () => {
    expect(BADGES.map((b) => b.key)).toEqual(["xp-1", "gold-1", "heart-1", "xp-100", "gold-5", "heart-5", "streak-1", "xp-500", "gold-20", "streak-4", "xp-1000"]);
  });
  it("aucun badge au départ", () => {
    expect(badgesFor({ xp: 0, perfectPeriods: 0, hearts: 0, streaks: 0 }).some((b) => b.earned)).toBe(false);
    expect(state(0, 0, 0)["xp-1"]).toBe("0/1");
  });
  it("débloque chaque badge pile à son objectif et montre la progression des autres", () => {
    expect(state(1, 0, 0)).toMatchObject({ "xp-1": "ok", "xp-100": "1/100", "gold-1": "0/1", "heart-1": "0/1" });
    expect(state(99, 4, 4)).toMatchObject({ "xp-100": "99/100", "gold-1": "ok", "gold-5": "4/5", "heart-1": "ok", "heart-5": "4/5" });
    expect(state(100, 5, 5)).toMatchObject({ "xp-100": "ok", "gold-5": "ok", "heart-5": "ok", "xp-500": "100/500", "gold-20": "5/20" });
    expect(state(1000, 20, 9)).toMatchObject({ "xp-500": "ok", "xp-1000": "ok", "gold-20": "ok" });
    expect(state(0, 0, 0, 1)).toMatchObject({ "streak-1": "ok", "streak-4": "1/4" });
    expect(state(0, 0, 0, 4)).toMatchObject({ "streak-1": "ok", "streak-4": "ok" });
    expect(badgesFor({ xp: 5000, perfectPeriods: 99, hearts: 99, streaks: 99 }).every((b) => b.earned && b.value === b.goal)).toBe(true);
  });
  it("borne un compteur négatif à zéro", () => {
    expect(state(-5, -1, -1, -1)).toMatchObject({ "xp-1": "0/1", "gold-1": "0/1", "heart-1": "0/1", "streak-1": "0/1" });
  });
});
