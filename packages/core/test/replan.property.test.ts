import { describe, it } from "vitest";
import fc from "fast-check";
import { HALF_DAY_MS, movedDeadline } from "../src/replan";
import { nextSettleAt } from "../src/schedule";

const ALL = [0, 1, 2, 3, 4, 5, 6];
const zones = fc.constantFrom("Europe/Paris", "UTC", "America/New_York", "Asia/Tokyo");
// instants de 2026 et 2027, changements d'heure compris
const instants = fc.integer({ min: Date.UTC(2026, 0, 1), max: Date.UTC(2027, 11, 31) });
const hours = fc.integer({ min: 0, max: 23 });

describe("propriétés du changement d'heure de validation", () => {
  it("une échéance du calendrier ne bouge pas tant que l'heure ne change pas", () => {
    fc.assert(fc.property(instants, zones, hours, (now, timeZone, hour) => {
      const end = nextSettleAt(now, timeZone, ALL, hour);
      return movedDeadline(end, { timeZone, days: ALL, hour }) === end;
    }));
  });

  it("chaque jour : la nouvelle échéance est une échéance du nouveau calendrier, à une demi-journée au plus de l'ancienne (une heure de marge aux changements d'heure)", () => {
    fc.assert(fc.property(instants, zones, hours, hours, (now, timeZone, before, after) => {
      const end = nextSettleAt(now, timeZone, ALL, before);
      const moved = movedDeadline(end, { timeZone, days: ALL, hour: after });
      const isDeadline = nextSettleAt(moved - 1, timeZone, ALL, after) === moved;
      return isDeadline && moved > end - HALF_DAY_MS && moved <= end + HALF_DAY_MS + 3_600_000;
    }));
  });

  it("aller puis revenir à l'heure d'origine rend l'échéance d'origine, hors écart d'exactement une demi-journée", () => {
    fc.assert(fc.property(instants, hours, hours, (now, before, after) => {
      fc.pre(Math.abs(before - after) !== 12);
      const end = nextSettleAt(now, "UTC", ALL, before);
      const there = movedDeadline(end, { timeZone: "UTC", days: ALL, hour: after });
      return movedDeadline(there, { timeZone: "UTC", days: ALL, hour: before }) === end;
    }));
  });
});
