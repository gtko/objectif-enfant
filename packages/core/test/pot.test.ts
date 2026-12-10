import { describe, expect, it } from "vitest";
import { giftAmount, MAX_POT_TARGET, MAX_TEAM_BONUS, MIN_POT_TARGET, potFull, potLeft, teamGain, teamWins } from "../src/pot";

describe("cagnotte commune", () => {
  it("borne l'objectif et le bonus d'équipe", () => {
    expect([MIN_POT_TARGET, MAX_POT_TARGET, MAX_TEAM_BONUS]).toEqual([10, 5000, 20]);
  });

  it("dit ce qu'il reste à remplir, jamais moins que zéro", () => {
    expect(potLeft(0, 100)).toBe(100);
    expect(potLeft(60, 100)).toBe(40);
    expect(potLeft(100, 100)).toBe(0);
    expect(potLeft(130, 100)).toBe(0);
  });

  it("est pleine à l'objectif, pas avant, et jamais sans objectif", () => {
    expect(potFull(99, 100)).toBe(false);
    expect(potFull(100, 100)).toBe(true);
    expect(potFull(101, 100)).toBe(true);
    expect(potFull(0, 0)).toBe(false);
  });

  it("l'enfant ne verse ni plus que sa cagnotte, ni plus que ce qui manque", () => {
    expect(giftAmount(5, 20, 100)).toBe(5);
    expect(giftAmount(50, 20, 100)).toBe(20);
    expect(giftAmount(50, 80, 30)).toBe(30);
    expect(giftAmount(5.9, 20, 100)).toBe(5);
    expect(giftAmount(-3, 20, 100)).toBe(0);
    expect(giftAmount(5, 0, 100)).toBe(0);
    expect(giftAmount(5, 20, 0)).toBe(0);
  });
});

describe("défi d'équipe", () => {
  const p = (endAt: number, earned: number, max = 10) => ({ endAt, earned, max });

  it("compte une échéance quand tous les enfants présents ont réussi leur période", () => {
    expect(teamWins([p(1, 8), p(1, 10)])).toBe(1);
    expect(teamWins([p(1, 8), p(1, 7)])).toBe(0);
    expect(teamWins([p(1, 7), p(1, 10)])).toBe(0);
    expect(teamWins([])).toBe(0);
  });

  it("compte chaque échéance à part, dans n'importe quel ordre", () => {
    expect(teamWins([p(1, 10), p(2, 5), p(3, 9), p(1, 9), p(2, 10), p(3, 8)])).toBe(2);
    expect(teamWins([p(1, 10), p(2, 10), p(3, 10)])).toBe(3);
  });

  it("un enfant en pause n'empêche pas les autres, mais une échéance toute en pause ne compte pas", () => {
    expect(teamWins([p(1, 0, 0), p(1, 9)])).toBe(1);
    expect(teamWins([p(1, 9), p(1, 0, 0)])).toBe(1);
    expect(teamWins([p(1, 0, 0), p(1, 0, 0)])).toBe(0);
    expect(teamWins([p(1, 0, 0), p(1, 3)])).toBe(0);
  });

  it("ajoute le bonus de chaque défi réussi sans dépasser l'objectif", () => {
    expect(teamGain(2, 5, 100)).toBe(10);
    expect(teamGain(3, 5, 12)).toBe(12);
    expect(teamGain(0, 5, 100)).toBe(0);
    expect(teamGain(2, 0, 100)).toBe(0);
    expect(teamGain(2, 5, 0)).toBe(0);
    expect(teamGain(2, 5, -4)).toBe(0);
  });
});
