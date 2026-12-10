import { describe, it } from "vitest";
import fc from "fast-check";
import { giftAmount, potFull, potLeft, teamGain, teamWins } from "../src/pot";

const period = fc.record({ endAt: fc.integer({ min: 1, max: 5 }), max: fc.constantFrom(0, 10, 50), earned: fc.integer({ min: 0, max: 50 }) })
  .map((p) => ({ ...p, earned: Math.min(p.earned, p.max) }));

describe("propriétés de la cagnotte commune", () => {
  it("un versement ne dépasse jamais la cagnotte de l'enfant ni ce qui manque, et ne fait jamais déborder l'objectif", () => {
    fc.assert(
      fc.property(fc.integer({ min: -50, max: 500 }), fc.nat({ max: 500 }), fc.nat({ max: 500 }), fc.nat({ max: 500 }), (asked, wallet, saved, target) => {
        const gift = giftAmount(asked, wallet, potLeft(saved, target));
        return gift >= 0 && gift <= wallet && gift <= Math.max(0, asked) && (saved > target || saved + gift <= target);
      }),
    );
  });

  it("remplir ce qui manque suffit toujours à atteindre l'objectif", () => {
    fc.assert(fc.property(fc.nat({ max: 500 }), fc.integer({ min: 1, max: 500 }), (saved, target) => potFull(saved + potLeft(saved, target), target)));
  });

  it("il n'y a jamais plus de défis réussis que d'échéances, et l'ordre des périodes ne change rien", () => {
    fc.assert(
      fc.property(fc.array(period, { maxLength: 15 }), (periods) => {
        const wins = teamWins(periods);
        const ends = new Set(periods.filter((p) => p.max > 0).map((p) => p.endAt)).size;
        return wins >= 0 && wins <= ends && teamWins([...periods].reverse()) === wins;
      }),
    );
  });

  it("une période ratée de plus ne fait jamais gagner un défi", () => {
    fc.assert(
      fc.property(fc.array(period, { maxLength: 15 }), fc.integer({ min: 1, max: 5 }), (periods, endAt) =>
        teamWins([...periods, { endAt, earned: 0, max: 10 }]) <= teamWins(periods)),
    );
  });

  it("le bonus d'équipe reste entre zéro et ce qui manque", () => {
    fc.assert(
      fc.property(fc.nat({ max: 20 }), fc.nat({ max: 20 }), fc.integer({ min: -10, max: 300 }), (wins, bonus, left) => {
        const gain = teamGain(wins, bonus, left);
        return gain >= 0 && gain <= Math.max(0, left) && gain <= wins * bonus;
      }),
    );
  });
});
