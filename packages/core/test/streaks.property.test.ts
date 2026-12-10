import { describe, it } from "vitest";
import fc from "fast-check";
import { countStreak, isGoodPeriod, jokers, streakAlive, streakEarned } from "../src/streaks";

const period = fc.record({ max: fc.constantFrom(0, 5, 10, 50), earned: fc.integer({ min: 0, max: 50 }) }).map((p) => ({ max: p.max, earned: Math.min(p.earned, p.max) }));
const week = fc.array(period, { minLength: 0, maxLength: 7 });

describe("propriétés des séries souples", () => {
  it("les comptes sont cohérents : bonnes + ratées = présentes, jamais plus que la semaine", () => {
    fc.assert(
      fc.property(week, (periods) => {
        const c = countStreak(periods);
        return c.good + c.missed === c.present && c.present <= periods.length && c.good >= 0 && c.missed >= 0;
      }),
    );
  });

  it("une période parfaite est toujours bonne, une période vide ne l'est jamais", () => {
    fc.assert(fc.property(fc.integer({ min: 1, max: 1000 }), (max) => isGoodPeriod(max, max) && !isGoodPeriod(0, max)));
  });

  it("gagner plus de points dans une période ne fait jamais perdre la série", () => {
    fc.assert(
      fc.property(week, fc.nat({ max: 6 }), (periods, index) => {
        const better = periods.map((p, i) => (i === index ? { ...p, earned: p.max } : p));
        return !streakEarned(periods) || streakEarned(better);
      }),
    );
  });

  it("une série réussie sur une semaine complète était jouable jusqu'au bout", () => {
    fc.assert(fc.property(week, (periods) => !streakEarned(periods) || streakAlive(periods, 7)));
  });

  it("les jokers ne dépassent jamais 2 sur 7 et grandissent avec la présence", () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 100 }), (n) => jokers(n) * 7 <= n * 2 && jokers(n) <= jokers(n + 1)));
  });
});
