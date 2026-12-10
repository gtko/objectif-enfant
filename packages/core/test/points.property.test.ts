import { describe, it } from "vitest";
import fc from "fast-check";
import { applyDelta, weekScore, canBuy } from "../src/points";

const budget = fc.integer({ min: 0, max: 200 }).chain((max) =>
  fc.record({ base: fc.integer({ min: 0, max }), max: fc.constant(max) }),
);
const deltas = fc.array(fc.integer({ min: -20, max: 20 }), { maxLength: 60 });

describe("propriétés des points", () => {
  it("le score reste toujours entre 0 et le plafond", () => {
    fc.assert(
      fc.property(budget, deltas, (b, ds) => {
        const s = weekScore(b, ds);
        return s >= 0 && s <= b.max;
      }),
    );
  });
  it("appliquer le delta effectif garde le score dans les bornes", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 50 }), fc.integer({ min: -60, max: 60 }), (score, req) => {
        const d = applyDelta(score, req, 50);
        return score + d >= 0 && score + d <= 50 && Math.abs(d) <= Math.abs(req);
      }),
    );
  });
  it("on ne peut jamais acheter plus cher que sa cagnotte", () => {
    fc.assert(fc.property(fc.nat(), fc.integer(), (w, c) => !canBuy(w, c) || c <= w));
  });
});
