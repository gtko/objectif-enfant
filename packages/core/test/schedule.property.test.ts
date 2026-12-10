import { describe, it } from "vitest";
import fc from "fast-check";
import { nextSettleAt } from "../src/schedule";

describe("propriétés du calendrier", () => {
  it("la prochaine clôture est dans le futur et à moins de 8 jours", () => {
    const zones = fc.constantFrom("Europe/Paris", "Europe/Zurich", "America/Montreal", "Asia/Tokyo", "UTC");
    fc.assert(
      fc.property(
        fc.integer({ min: Date.parse("2024-01-01"), max: Date.parse("2032-01-01") }),
        zones,
        fc.integer({ min: 0, max: 6 }),
        fc.integer({ min: 0, max: 23 }),
        (now, tz, dow, hour) => {
          const at = nextSettleAt(now, tz, dow, hour);
          return at > now && at - now <= 8 * 86_400_000;
        },
      ),
    );
  });
});
