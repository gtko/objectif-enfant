import { describe, it } from "vitest";
import fc from "fast-check";
import { daysToMask, isDaily, maskToDays, normalizeDays, pointsPerWeek, timeToAfford } from "../src/rhythm";

const days = fc.array(fc.integer({ min: -2, max: 9 }), { maxLength: 12 });
const validDays = fc.uniqueArray(fc.integer({ min: 0, max: 6 }), { minLength: 1, maxLength: 7 });

describe("propriétés du rythme", () => {
  it("le masque de bits redonne exactement les jours normalisés", () => {
    fc.assert(fc.property(days, (ds) => JSON.stringify(maskToDays(daysToMask(ds))) === JSON.stringify(normalizeDays(ds))));
  });

  it("le masque tient toujours sur 7 bits", () => {
    fc.assert(fc.property(days, (ds) => daysToMask(ds) >= 0 && daysToMask(ds) <= 127));
  });

  it("l'attente annoncée suffit toujours à payer la récompense, et jamais une période de trop en jours", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 5000 }), fc.integer({ min: 0, max: 5000 }), fc.integer({ min: 1, max: 100 }), validDays, (cost, wallet, pts, ds) => {
        const rhythm = { periodPoints: pts, settleDays: ds };
        const wait = timeToAfford(cost, wallet, rhythm);
        const perUnit = wait.unit === "day" || !isDaily(ds) ? pts : pointsPerWeek(rhythm);
        const enough = wallet + wait.count * perUnit >= cost;
        const tight = wait.count === 0 || wallet + (wait.count - 1) * perUnit < cost;
        return enough && tight;
      }),
    );
  });
});
