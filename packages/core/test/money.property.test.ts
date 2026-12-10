import { describe, it } from "vitest";
import fc from "fast-check";
import { pointsToCents, suggestCost, weeksToAfford } from "../src/money";

describe("propriétés du barème", () => {
  it("le coût conseillé couvre toujours la valeur réelle", () => {
    fc.assert(
      fc.property(fc.nat(100_000), fc.integer({ min: 1, max: 100 }), (cents, cpp) =>
        pointsToCents(suggestCost(cents, cpp), cpp) >= cents,
      ),
    );
  });
  it("après les semaines annoncées, la cagnotte suffit", () => {
    fc.assert(
      fc.property(fc.nat(5000), fc.nat(5000), fc.integer({ min: 1, max: 100 }), (cost, wallet, weekly) =>
        wallet + weeksToAfford(cost, wallet, weekly) * weekly >= cost,
      ),
    );
  });
});
