import { describe, expect, it } from "vitest";
import { dayClosed, livedDay, morningHour, reopenedDeadline } from "../src/day";

const at = (iso: string): number => Date.parse(iso);
const cal = (hour: number, days: number[] = [0, 1, 2, 3, 4, 5, 6]) => ({ timeZone: "Europe/Paris", days, hour });
// Heures de Paris en décembre = UTC + 1. 23 décembre 2026 : un mercredi.

describe("livedDay", () => {
  it("commence à 6 h, ou à l'heure de la validation quand elle tombe le matin", () => {
    expect([0, 1, 5, 6, 7, 11, 12, 20].map(morningHour)).toEqual([6, 6, 6, 6, 7, 11, 6, 6]);
  });
  it("à 1 h 30, c'est encore la veille ; à 6 h, c'est un nouveau jour", () => {
    const eve = { start: at("2026-12-22T05:00:00Z"), end: at("2026-12-23T05:00:00Z") };
    expect(livedDay(at("2026-12-23T00:30:00Z"), cal(1))).toEqual(eve);
    expect(livedDay(at("2026-12-22T20:00:00Z"), cal(1))).toEqual(eve);
    expect(livedDay(at("2026-12-23T05:00:00Z"), cal(1)).start).toBe(eve.end);
  });
});

describe("dayClosed, validation automatique à 1 h", () => {
  const night = (d: number) => at(`2026-12-${d}T00:00:00Z`); // 1 h du matin à Paris
  const closed = (now: string, open: number, last: number | null) => dayClosed({ open, last }, at(now), cal(1));
  it("à 0 h 30, la journée de la veille se valide encore", () => {
    expect(closed("2026-12-22T23:30:00Z", night(23), night(22))).toBe(false);
  });
  it("à 1 h 30, elle est déjà validée ; le soir suivant se valide normalement", () => {
    expect(closed("2026-12-23T00:30:00Z", night(24), night(23))).toBe(true);
    expect(closed("2026-12-23T04:59:59Z", night(24), night(23))).toBe(true);
    expect(closed("2026-12-23T05:00:00Z", night(24), night(23))).toBe(false);
    expect(closed("2026-12-23T21:00:00Z", night(24), night(23))).toBe(false);
  });
  it("validée le soir en avance, elle reste fermée toute la nuit", () => {
    expect(closed("2026-12-22T21:00:00Z", night(24), night(23))).toBe(true);
    expect(closed("2026-12-22T23:40:00Z", night(24), night(23))).toBe(true);
  });
  it("rouverte dans la nuit (fin à 6 h), elle se valide de nouveau", () => {
    expect(closed("2026-12-22T23:40:00Z", at("2026-12-23T05:00:00Z"), night(22))).toBe(false);
  });
});

describe("dayClosed, autres rythmes", () => {
  const eight = (d: number) => at(`2026-12-${d}T19:00:00Z`); // 20 h à Paris
  it("à 20 h : validée toute seule, la journée est fermée jusqu'au matin", () => {
    expect(dayClosed({ open: eight(23), last: eight(22) }, at("2026-12-22T19:30:00Z"), cal(20))).toBe(true);
    expect(dayClosed({ open: eight(23), last: eight(22) }, at("2026-12-22T23:30:00Z"), cal(20))).toBe(true);
    expect(dayClosed({ open: eight(23), last: eight(22) }, at("2026-12-23T18:00:00Z"), cal(20))).toBe(false);
  });
  it("première journée, ou bilan d'un autre rythme : rien n'est encore validé", () => {
    const now = at("2026-12-22T19:30:00Z");
    expect(dayClosed({ open: eight(23), last: null }, now, cal(20))).toBe(false);
    expect(dayClosed({ open: eight(23), last: at("2026-12-25T17:00:00Z") }, now, cal(20))).toBe(false);
    expect(dayClosed({ open: eight(23), last: at("2026-12-22T05:00:00Z") }, now, cal(20))).toBe(false);
    expect(dayClosed({ open: eight(23), last: at("2026-12-23T05:00:00Z") }, now, cal(20))).toBe(true);
  });
  it("du lundi au vendredi, le samedi ouvre sur le lundi", () => {
    expect(dayClosed({ open: eight(28), last: eight(25) }, at("2026-12-26T10:00:00Z"), cal(20, [1, 2, 3, 4, 5]))).toBe(false);
  });
});

describe("reopenedDeadline", () => {
  it("garde l'échéance prévue quand il reste du temps", () => {
    const end = at("2026-12-24T00:00:00Z");
    expect(reopenedDeadline(end, at("2026-12-23T11:00:00Z"), cal(1))).toBe(end);
    expect(reopenedDeadline(end, end - 3_600_001, cal(1))).toBe(end);
  });
  it("sinon la journée se referme toute seule à 6 h", () => {
    const morning = at("2026-12-24T05:00:00Z");
    expect(reopenedDeadline(at("2026-12-24T00:00:00Z"), at("2026-12-23T23:00:00Z"), cal(1))).toBe(morning);
    expect(reopenedDeadline(at("2026-12-24T00:00:00Z"), at("2026-12-24T00:30:00Z"), cal(1))).toBe(morning);
  });
});
