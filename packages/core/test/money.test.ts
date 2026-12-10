import { describe, expect, it } from "vitest";
import { pointsToCents, suggestCost, formatMoney, weeksToAfford } from "../src/money";

describe("barème points ↔ argent", () => {
  it("50 points à 5 centimes valent 2,50 €", () => {
    expect(pointsToCents(50, 5)).toBe(250);
  });
  it("800 Robux à 9,99 € coûtent 200 points", () => {
    expect(suggestCost(999, 5)).toBe(200);
  });
  it("arrondit le coût au point supérieur", () => {
    expect(suggestCost(1001, 5)).toBe(201);
  });
  it("formate en euros à la française", () => {
    expect(formatMoney(999, "EUR").replace(/\s/g, " ")).toBe("9,99 €");
  });
  it("calcule le nombre de semaines parfaites pour s'offrir une récompense", () => {
    expect(weeksToAfford(200, 0, 50)).toBe(4);
    expect(weeksToAfford(200, 170, 50)).toBe(1);
    expect(weeksToAfford(200, 250, 50)).toBe(0);
  });
});
