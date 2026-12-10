import { describe, expect, it } from "vitest";
import { lastSettleAt, nextSettleAt, validatedEarly } from "../src/schedule";

const iso = (ms: number) => new Date(ms).toISOString();

describe("nextSettleAt (vendredi 18h, Europe/Paris)", () => {
  it("un jeudi donne le vendredi qui suit à 18h heure de Paris", () => {
    // jeudi 10 décembre 2026, 11h UTC -> vendredi 11 décembre 18h Paris = 17h UTC (hiver)
    expect(iso(nextSettleAt(Date.parse("2026-12-10T11:00:00Z"), "Europe/Paris", [5], 18))).toBe("2026-12-11T17:00:00.000Z");
  });
  it("un vendredi après 18h donne le vendredi suivant", () => {
    expect(iso(nextSettleAt(Date.parse("2026-12-11T17:30:00Z"), "Europe/Paris", [5], 18))).toBe("2026-12-18T17:00:00.000Z");
  });
  it("gère l'heure d'été", () => {
    // mercredi 1er juillet 2026 -> vendredi 3 juillet 18h Paris = 16h UTC
    expect(iso(nextSettleAt(Date.parse("2026-07-01T08:00:00Z"), "Europe/Paris", [5], 18))).toBe("2026-07-03T16:00:00.000Z");
  });
  it("respecte un autre fuseau", () => {
    expect(iso(nextSettleAt(Date.parse("2026-12-10T11:00:00Z"), "America/Montreal", [5], 18))).toBe("2026-12-11T23:00:00.000Z");
  });
});

describe("nextSettleAt (tous les soirs à 20h, Europe/Paris)", () => {
  const ALL = [0, 1, 2, 3, 4, 5, 6];
  const at = (now: string, days: number[] = ALL) => iso(nextSettleAt(Date.parse(now), "Europe/Paris", days, 20));

  it("avant 20h, c'est ce soir", () => {
    // jeudi 10 décembre 2026, 20h Paris = 19h UTC
    expect(at("2026-12-10T11:00:00Z")).toBe("2026-12-10T19:00:00.000Z");
  });
  it("à 20h pile, c'est déjà demain (strictement après)", () => {
    expect(at("2026-12-10T19:00:00Z")).toBe("2026-12-11T19:00:00.000Z");
    expect(at("2026-12-10T18:59:59Z")).toBe("2026-12-10T19:00:00.000Z");
  });
  it("du lundi au vendredi, le vendredi soir passé renvoie au lundi", () => {
    expect(at("2026-12-11T19:30:00Z", [1, 2, 3, 4, 5])).toBe("2026-12-14T19:00:00.000Z");
    expect(at("2026-12-12T10:00:00Z", [1, 2, 3, 4, 5])).toBe("2026-12-14T19:00:00.000Z");
  });
  it("un seul jour, déjà passé aujourd'hui, renvoie sept jours plus tard", () => {
    expect(at("2026-12-10T19:30:00Z", [4])).toBe("2026-12-17T19:00:00.000Z");
  });
  it("passe le changement de mois et d'année", () => {
    expect(at("2026-12-31T21:00:00Z")).toBe("2027-01-01T19:00:00.000Z");
  });
  it("refuse une liste de jours vide", () => {
    expect(() => nextSettleAt(Date.parse("2026-12-10T11:00:00Z"), "Europe/Paris", [], 20)).toThrow("aucun jour de validation");
  });
});

describe("validatedEarly", () => {
  const ALL = [0, 1, 2, 3, 4, 5, 6];
  const now = Date.parse("2026-12-10T17:00:00Z"); // jeudi 18h à Paris
  const tonight = Date.parse("2026-12-10T19:00:00Z");
  const early = (endAt: number) => validatedEarly(endAt, now, { timeZone: "Europe/Paris", days: ALL, hour: 20 });

  it("la période qui se termine ce soir n'est pas encore validée", () => {
    expect(early(tonight)).toBe(false);
  });
  it("une période en retard (échéance passée) non plus", () => {
    expect(early(tonight - 86_400_000)).toBe(false);
  });
  it("la période qui se termine demain soir a déjà été validée aujourd'hui", () => {
    expect(early(tonight + 86_400_000)).toBe(true);
    expect(early(tonight + 1)).toBe(true);
  });
});

describe("lastSettleAt", () => {
  const ALL = [0, 1, 2, 3, 4, 5, 6];
  const at = (now: string, days: number[], hour = 20) => iso(lastSettleAt(Date.parse(now), "Europe/Paris", days, hour));

  it("un jeudi matin, le dernier dimanche 20 h est celui d'il y a quatre jours", () => {
    expect(at("2026-12-10T11:00:00Z", [0])).toBe("2026-12-06T19:00:00.000Z");
  });
  it("à l'heure pile, l'échéance vient de tomber", () => {
    expect(at("2026-12-06T19:00:00Z", [0])).toBe("2026-12-06T19:00:00.000Z");
    expect(at("2026-12-06T18:59:59Z", [0])).toBe("2026-11-29T19:00:00.000Z");
  });
  it("tous les jours : hier soir avant 20 h, ce soir après", () => {
    expect(at("2026-12-10T11:00:00Z", ALL)).toBe("2026-12-09T19:00:00.000Z");
    expect(at("2026-12-10T19:30:00Z", ALL)).toBe("2026-12-10T19:00:00.000Z");
  });
  it("du lundi au vendredi, le week-end renvoie au vendredi soir", () => {
    expect(at("2026-12-13T10:00:00Z", [1, 2, 3, 4, 5])).toBe("2026-12-11T19:00:00.000Z");
  });
  it("gère l'heure d'été, le changement d'année et un autre fuseau", () => {
    expect(at("2026-07-01T08:00:00Z", [5], 18)).toBe("2026-06-26T16:00:00.000Z");
    expect(at("2027-01-01T10:00:00Z", [4])).toBe("2026-12-31T19:00:00.000Z");
    expect(iso(lastSettleAt(Date.parse("2026-12-10T11:00:00Z"), "America/Montreal", [5], 18))).toBe("2026-12-04T23:00:00.000Z");
  });
  it("refuse une liste de jours vide", () => {
    expect(() => lastSettleAt(Date.parse("2026-12-10T11:00:00Z"), "Europe/Paris", [], 20)).toThrow("lastSettleAt: aucun jour de validation");
  });
});
