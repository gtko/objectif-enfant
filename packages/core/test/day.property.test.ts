import fc from "fast-check";
import { describe, it } from "vitest";
import { dayClosed, livedDay, reopenedDeadline } from "../src/day";
import { nextSettleAt } from "../src/schedule";

const ALL = [0, 1, 2, 3, 4, 5, 6];
const instant = fc.integer({ min: Date.parse("2024-01-01"), max: Date.parse("2032-01-01") });
const calendar = fc.record({ timeZone: fc.constantFrom("Europe/Paris", "America/Montreal", "Asia/Tokyo", "UTC"), days: fc.constant(ALL), hour: fc.integer({ min: 0, max: 23 }) });

describe("propriétés de la journée vécue", () => {
  it("contient l'instant présent et dure 23 à 25 h", () => {
    fc.assert(fc.property(instant, calendar, (now, cal) => {
      const { start, end } = livedDay(now, cal);
      return start <= now && now < end && end - start >= 23 * 3_600_000 && end - start <= 25 * 3_600_000;
    }));
  });

  it("valider ferme la journée jusqu'au matin, et la suivante se valide dès le matin", () => {
    fc.assert(fc.property(instant, calendar, (now, cal) => {
      const day = livedDay(now, cal);
      const due = nextSettleAt(day.start, cal.timeZone, ALL, cal.hour);
      const ends = { open: nextSettleAt(Math.max(due, now), cal.timeZone, ALL, cal.hour), last: due };
      return dayClosed(ends, now, cal) && dayClosed(ends, day.end - 1, cal) && !dayClosed(ends, day.end, cal);
    }));
  });

  it("une journée rouverte se valide de nouveau tout de suite", () => {
    fc.assert(fc.property(instant, calendar, (now, cal) => {
      const due = nextSettleAt(livedDay(now, cal).start, cal.timeZone, ALL, cal.hour);
      const end = reopenedDeadline(due, now, cal);
      return end > now && !dayClosed({ open: end, last: null }, now, cal);
    }));
  });
});
