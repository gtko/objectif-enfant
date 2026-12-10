import { describe, expect, it } from "vitest";
import { afford, capitalize, countdown, plural, pointsValue, relativeTime, rhythmWords, waitCount, waitText } from "../src/ui/format";
import type { Family } from "../src/data/types";

const family = { centsPerPoint: 5, currency: "EUR" } as Family;
const NOW = Date.UTC(2026, 11, 11, 12, 0);

describe("formats affichés aux enfants", () => {
  it("accorde le pluriel", () => {
    expect(plural(1, "point")).toBe("1 point");
    expect(plural(2, "point")).toBe("2 points");
    expect(plural(-3, "point")).toBe("-3 points");
  });

  it("donne la valeur en euros des points (1 point = 5 centimes)", () => {
    expect(pointsValue(200, family).replace(/\s/g, " ")).toBe("10,00 €");
  });

  it("dit « à l'instant » puis compte les minutes", () => {
    expect(relativeTime(NOW, NOW)).toBe("à l'instant");
    expect(relativeTime(NOW - 5 * 60_000, NOW)).toBe("il y a 5 min");
  });

  it("compte à rebours jusqu'à la clôture", () => {
    expect(countdown(NOW + 2 * 86_400_000 + 3 * 3_600_000, NOW)).toBe("2 jours et 3 heures");
    expect(countdown(NOW + 3_600_000 + 5 * 60_000, NOW)).toBe("1 heure et 5 min");
    expect(countdown(NOW + 7 * 60_000, NOW)).toBe("7 min");
    expect(countdown(NOW - 1, NOW)).toBe("0 min");
  });

  it("parle de semaine avec un seul jour de bilan, de journée avec plusieurs", () => {
    expect(rhythmWords({ settleDays: [5] })).toMatchObject({ daily: false, period: "semaine", now: "cette semaine", each: "Chaque semaine", per: "par semaine", last: "La semaine dernière" });
    expect(rhythmWords({ settleDays: [0, 1, 2, 3, 4, 5, 6] })).toMatchObject({ daily: true, period: "journée", now: "aujourd'hui", each: "Chaque jour", per: "par jour", last: "La dernière fois" });
    expect(capitalize("aujourd'hui")).toBe("Aujourd'hui");
    expect(capitalize("")).toBe("");
  });

  it("annonce l'attente avant une récompense en jours ou en semaines", () => {
    const daily = { periodPoints: 10, settleDays: [0, 1, 2, 3, 4, 5, 6] };
    const weekly = { periodPoints: 50, settleDays: [5] };
    expect(waitText(afford(200, 0, weekly))).toBe("4 semaines parfaites");
    expect(waitText(afford(50, 0, weekly))).toBe("1 semaine parfaite");
    expect(waitText(afford(200, 0, daily))).toBe("3 semaines parfaites");
    expect(waitText(afford(40, 0, daily))).toBe("4 jours parfaits");
    expect(waitText(afford(40, 30, daily))).toBe("1 jour parfait");
    expect(waitCount(afford(200, 160, daily))).toBe("4 jours");
    expect(waitCount(afford(200, 0, weekly))).toBe("4 semaines");
  });
});
