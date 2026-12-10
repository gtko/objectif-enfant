import { describe, it } from "vitest";
import fc from "fast-check";
import { isPositivePeriod, jokersLeft, periodBase, privilegeKept } from "../src/positive";
import { weekScore } from "../src/points";

describe("propriétés de la méthode positive", () => {
  it("avec des bonnes actions seulement, le score d'une période positive ne baisse jamais et ne dépasse pas le plafond", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 100 }), fc.array(fc.integer({ min: 0, max: 20 }), { maxLength: 30 }), (max, gains) => {
        const budget = { base: periodBase(max, true), max };
        let before = 0;
        return gains.every((_, i) => {
          const score = weekScore(budget, gains.slice(0, i + 1));
          const ok = score >= before && score <= max;
          before = score;
          return ok;
        });
      }),
    );
  });

  it("une période qui part de son capital n'est jamais positive, une période qui part de zéro sous un plafond l'est toujours", () => {
    fc.assert(fc.property(fc.integer({ min: 1, max: 1000 }), (points) =>
      !isPositivePeriod(periodBase(points, false), points) && isPositivePeriod(periodBase(points, true), points)));
  });

  it("les jokers restants sont bornés et ne remontent jamais quand une règle de plus est oubliée", () => {
    fc.assert(
      fc.property(fc.nat({ max: 5 }), fc.nat({ max: 20 }), (total, used) => {
        const left = jokersLeft(total, used);
        return left >= 0 && left <= total && jokersLeft(total, used + 1) <= left && privilegeKept(total, used) === left > 0;
      }),
    );
  });
});
