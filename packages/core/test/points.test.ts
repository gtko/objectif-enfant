import { describe, expect, it } from "vitest";
import { applyDelta, weekScore, canBuy, canTakeBack, settleWeek } from "../src/points";

describe("weekScore", () => {
  it("part du capital de la semaine", () => {
    expect(weekScore({ base: 50, max: 50 }, [])).toBe(50);
  });
  it("retire les pénalités", () => {
    expect(weekScore({ base: 50, max: 50 }, [-1, -1, -3])).toBe(45);
  });
  it("ne descend jamais sous zéro", () => {
    expect(weekScore({ base: 5, max: 50 }, [-10])).toBe(0);
  });
  it("ne dépasse jamais le plafond hebdomadaire", () => {
    expect(weekScore({ base: 50, max: 50 }, [-2, 5])).toBe(50);
  });
});

describe("applyDelta", () => {
  it("applique une pénalité entière quand il reste des points", () => {
    expect(applyDelta(50, -1, 50)).toBe(-1);
  });
  it("une pénalité ne retire que ce qui reste", () => {
    expect(applyDelta(2, -5, 50)).toBe(-2);
  });
  it("un bonus est rogné au plafond", () => {
    expect(applyDelta(48, 5, 50)).toBe(2);
  });
  it("un bonus vaut zéro quand le plafond est atteint", () => {
    expect(applyDelta(50, 3, 50)).toBe(0);
  });
});

describe("settleWeek", () => {
  it("verse le score de la semaine dans la cagnotte", () => {
    expect(settleWeek({ wallet: 120, base: 50, max: 50 }, [-4, 1])).toEqual({ earned: 47, wallet: 167 });
  });
});

describe("canBuy", () => {
  it("autorise l'achat si la cagnotte suffit", () => {
    expect(canBuy(200, 200)).toBe(true);
    expect(canBuy(199, 200)).toBe(false);
  });
  it("refuse un coût nul ou négatif", () => {
    expect(canBuy(100, 0)).toBe(false);
  });
});

describe("canTakeBack", () => {
  it("reprend les points d'un bilan tant que la cagnotte les contient encore", () => {
    expect([canTakeBack(10, 9), canTakeBack(10, 10), canTakeBack(9, 10)]).toEqual([true, true, false]);
  });
});
