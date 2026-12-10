import { describe, it } from "vitest";
import fc from "fast-check";
import { badgesFor, levelFloor, levelFor, xpGain } from "../src/levels";

const xp = fc.integer({ min: 0, max: 200_000 });
const count = fc.integer({ min: 0, max: 500 });

describe("propriétés de la progression", () => {
  it("l'XP est toujours entre le seuil du niveau et celui du suivant", () => {
    fc.assert(
      fc.property(xp, (points) => {
        const l = levelFor(points);
        return l.level >= 1 && l.floor <= points && points < l.next && l.floor === levelFloor(l.level) && l.next === levelFloor(l.level + 1);
      }),
    );
  });

  it("gagner des points ne fait jamais baisser le niveau", () => {
    fc.assert(fc.property(xp, fc.integer({ min: -100, max: 5000 }), (points, earned) => levelFor(points + xpGain(earned)).level >= levelFor(points).level));
  });

  it("les seuils des niveaux sont strictement croissants", () => {
    fc.assert(fc.property(fc.integer({ min: 1, max: 300 }), (level) => levelFloor(level) < levelFloor(level + 1)));
  });

  it("un badge gagné ne se perd pas quand les compteurs montent", () => {
    fc.assert(
      fc.property(xp, count, count, xp, count, count, (a, b, c, da, db, dc) => {
        const before = badgesFor({ xp: a, perfectPeriods: b, hearts: c, streaks: c });
        const after = badgesFor({ xp: a + da, perfectPeriods: b + db, hearts: c + dc, streaks: c + dc });
        return before.every((badge, i) => !badge.earned || after[i]?.earned === true) && after.every((badge) => badge.value >= 0 && badge.value <= badge.goal);
      }),
    );
  });
});
