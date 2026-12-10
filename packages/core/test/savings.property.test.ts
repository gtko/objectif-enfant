import { describe, it } from "vitest";
import fc from "fast-check";
import { boostedCost, interestDay, weeklyInterest } from "../src/savings";

const wallet = fc.integer({ min: 0, max: 100_000 });
const percent = fc.integer({ min: 0, max: 100 });
const cap = fc.integer({ min: 0, max: 2000 });

describe("propriétés de l'épargne", () => {
  it("les intérêts sont un entier entre 0 et le plafond, et ne dépassent jamais 20 % de la cagnotte (à l'arrondi près)", () => {
    fc.assert(
      fc.property(wallet, percent, cap, (w, p, c) => {
        const gain = weeklyInterest(w, p, c);
        return Number.isInteger(gain) && gain >= 0 && gain <= c && gain <= w * 0.2 + 0.5;
      }),
    );
  });

  it("une cagnotte plus grosse ou un taux plus haut ne rapportent jamais moins", () => {
    fc.assert(
      fc.property(wallet, wallet, percent, percent, cap, (a, b, p, q, c) => {
        const [small, big] = a <= b ? [a, b] : [b, a];
        const [low, high] = p <= q ? [p, q] : [q, p];
        return weeklyInterest(small, low, c) <= weeklyInterest(big, low, c) && weeklyInterest(small, low, c) <= weeklyInterest(small, high, c);
      }),
    );
  });

  it("le jour des intérêts est toujours un des jours de validation", () => {
    fc.assert(
      fc.property(fc.uniqueArray(fc.integer({ min: 0, max: 6 }), { minLength: 1, maxLength: 7 }), (days) => days.includes(interestDay(days))),
    );
  });

  it("avec un coup de pouce, l'enfant paie entre 1 point et le prix affiché, et jamais plus quand les parents offrent davantage", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 100_000 }), percent, percent, (cost, p, q) => {
        const [low, high] = p <= q ? [p, q] : [q, p];
        const price = boostedCost(cost, low);
        return Number.isInteger(price) && price >= 1 && price <= cost && boostedCost(cost, high) <= price;
      }),
    );
  });
});
