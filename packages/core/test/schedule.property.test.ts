import { describe, it } from "vitest";
import fc from "fast-check";
import { lastSettleAt, nextSettleAt, validatedEarly } from "../src/schedule";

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
          const at = nextSettleAt(now, tz, [dow], hour);
          return at > now && at - now <= 8 * 86_400_000;
        },
      ),
    );
  });

  const instant = fc.integer({ min: Date.parse("2024-01-01"), max: Date.parse("2032-01-01") });
  const zone = fc.constantFrom("Europe/Paris", "Europe/Zurich", "America/Montreal", "Asia/Tokyo", "UTC");
  const days = fc.uniqueArray(fc.integer({ min: 0, max: 6 }), { minLength: 1, maxLength: 7 });
  const hourOf = fc.integer({ min: 0, max: 23 });

  it("avec plusieurs jours, la prochaine validation est la plus proche de celles de chaque jour", () => {
    fc.assert(
      fc.property(instant, zone, days, hourOf, (now, tz, ds, hour) => {
        const each = ds.map((d) => nextSettleAt(now, tz, [d], hour));
        return nextSettleAt(now, tz, ds, hour) === Math.min(...each);
      }),
    );
  });

  it("tous les jours : jamais plus de 25 h d'attente, et la validation suivante arrive 23 à 25 h après", () => {
    fc.assert(
      fc.property(instant, zone, hourOf, (now, tz, hour) => {
        const all = [0, 1, 2, 3, 4, 5, 6];
        const first = nextSettleAt(now, tz, all, hour);
        const gap = nextSettleAt(first, tz, all, hour) - first;
        return first - now <= 25 * 3_600_000 && gap >= 23 * 3_600_000 && gap <= 25 * 3_600_000;
      }),
    );
  });

  it("la dernière échéance est passée, à moins de 8 jours, et la suivante est bien la prochaine", () => {
    fc.assert(
      fc.property(instant, zone, days, hourOf, (now, tz, ds, hour) => {
        const last = lastSettleAt(now, tz, ds, hour);
        return last <= now && now - last <= 8 * 86_400_000 && nextSettleAt(last, tz, ds, hour) === nextSettleAt(now, tz, ds, hour) && lastSettleAt(last, tz, ds, hour) === last;
      }),
    );
  });

  it("une période n'est « validée en avance » que si elle se termine après la prochaine échéance", () => {
    fc.assert(
      fc.property(instant, zone, days, hourOf, (now, tz, ds, hour) => {
        const next = nextSettleAt(now, tz, ds, hour);
        const after = nextSettleAt(next, tz, ds, hour);
        const calendar = { timeZone: tz, days: ds, hour };
        return !validatedEarly(next, now, calendar) && !validatedEarly(now, now, calendar) && validatedEarly(after, now, calendar);
      }),
    );
  });
});
