import { describe, expect, it } from "vitest";
import { DEFAULT_JOKERS, isPositivePeriod, jokersLeft, MAX_JOKERS, periodBase, privilegeKept } from "../src/positive";
import { applyDelta, weekScore } from "../src/points";

describe("méthode positive", () => {
  it("propose 3 jokers par défaut, 5 au plus", () => {
    expect([DEFAULT_JOKERS, MAX_JOKERS]).toEqual([3, 5]);
  });

  it("la période part de zéro en positif, du plafond en classique", () => {
    expect(periodBase(10, true)).toBe(0);
    expect(periodBase(10, false)).toBe(10);
    expect(periodBase(0, false)).toBe(0);
    expect(periodBase(-5, false)).toBe(0);
  });

  it("reconnaît une période positive : un plafond à gagner, pas un capital donné ni une pause", () => {
    expect(isPositivePeriod(0, 10)).toBe(true);
    expect(isPositivePeriod(10, 10)).toBe(false);
    expect(isPositivePeriod(0, 0)).toBe(false);
    expect(isPositivePeriod(9, 10)).toBe(true);
  });

  it("une période positive ne fait que monter jusqu'au plafond", () => {
    const budget = { base: periodBase(10, true), max: 10 };
    expect(weekScore(budget, [])).toBe(0);
    expect(weekScore(budget, [2, 3])).toBe(5);
    expect(weekScore(budget, [4, 4, 4])).toBe(10);
    expect(applyDelta(8, 5, 10)).toBe(2);
  });

  it("compte les jokers qui restent, jamais moins que zéro", () => {
    expect(jokersLeft(3, 0)).toBe(3);
    expect(jokersLeft(3, 2)).toBe(1);
    expect(jokersLeft(3, 3)).toBe(0);
    expect(jokersLeft(3, 7)).toBe(0);
    expect(jokersLeft(3, -2)).toBe(3);
    expect(jokersLeft(0, 0)).toBe(0);
  });

  it("le privilège du soir est gardé tant qu'il reste un joker", () => {
    expect(privilegeKept(3, 0)).toBe(true);
    expect(privilegeKept(3, 2)).toBe(true);
    expect(privilegeKept(3, 3)).toBe(false);
    expect(privilegeKept(1, 1)).toBe(false);
    expect(privilegeKept(0, 0)).toBe(false);
  });
});
