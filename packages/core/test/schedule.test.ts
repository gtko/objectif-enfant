import { describe, expect, it } from "vitest";
import { nextSettleAt } from "../src/schedule";

const iso = (ms: number) => new Date(ms).toISOString();

describe("nextSettleAt (vendredi 18h, Europe/Paris)", () => {
  it("un jeudi donne le vendredi qui suit à 18h heure de Paris", () => {
    // jeudi 10 décembre 2026, 11h UTC -> vendredi 11 décembre 18h Paris = 17h UTC (hiver)
    expect(iso(nextSettleAt(Date.parse("2026-12-10T11:00:00Z"), "Europe/Paris", 5, 18))).toBe("2026-12-11T17:00:00.000Z");
  });
  it("un vendredi après 18h donne le vendredi suivant", () => {
    expect(iso(nextSettleAt(Date.parse("2026-12-11T17:30:00Z"), "Europe/Paris", 5, 18))).toBe("2026-12-18T17:00:00.000Z");
  });
  it("gère l'heure d'été", () => {
    // mercredi 1er juillet 2026 -> vendredi 3 juillet 18h Paris = 16h UTC
    expect(iso(nextSettleAt(Date.parse("2026-07-01T08:00:00Z"), "Europe/Paris", 5, 18))).toBe("2026-07-03T16:00:00.000Z");
  });
  it("respecte un autre fuseau", () => {
    expect(iso(nextSettleAt(Date.parse("2026-12-10T11:00:00Z"), "America/Montreal", 5, 18))).toBe("2026-12-11T23:00:00.000Z");
  });
});
