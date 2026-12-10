import { describe, expect, it } from "vitest";
import { boostedCost, interestDay, MAX_BOOST, MAX_INTEREST, weeklyInterest } from "../src/savings";

describe("weeklyInterest", () => {
  it("5 % d'une cagnotte de 200 points rapportent 10 points", () => {
    expect(weeklyInterest(200, 5, 70)).toBe(10);
  });
  it("arrondit au point le plus proche", () => {
    expect(weeklyInterest(49, 5, 70)).toBe(2); // 2,45
    expect(weeklyInterest(50, 5, 70)).toBe(3); // 2,5
    expect(weeklyInterest(9, 5, 70)).toBe(0); // 0,45
    expect(weeklyInterest(10, 5, 70)).toBe(1); // 0,5
  });
  it("ne dépasse jamais le plafond d'une semaine parfaite", () => {
    expect(weeklyInterest(5000, 5, 70)).toBe(70);
    expect(weeklyInterest(1400, 5, 70)).toBe(70);
    expect(weeklyInterest(1380, 5, 70)).toBe(69);
  });
  it("ne rapporte rien sans cagnotte, sans taux ou sans plafond", () => {
    expect(weeklyInterest(0, 5, 70)).toBe(0);
    expect(weeklyInterest(-20, 5, 70)).toBe(0);
    expect(weeklyInterest(200, 0, 70)).toBe(0);
    expect(weeklyInterest(200, -5, 70)).toBe(0);
    expect(weeklyInterest(200, 5, 0)).toBe(0);
    expect(weeklyInterest(200, 5, -1)).toBe(0);
  });
  it("borne le taux au maximum réglable", () => {
    expect(MAX_INTEREST).toBe(20);
    expect(weeklyInterest(100, 50, 1000)).toBe(20);
    expect(weeklyInterest(100, 20, 1000)).toBe(20);
    expect(weeklyInterest(100, 19, 1000)).toBe(19);
  });
});

describe("interestDay", () => {
  it("rythme hebdomadaire : le jour du bilan", () => {
    expect(interestDay([5])).toBe(5);
    expect(interestDay([3])).toBe(3);
  });
  it("tous les jours : le dimanche", () => {
    expect(interestDay([0, 1, 2, 3, 4, 5, 6])).toBe(0);
    expect(interestDay([6, 0])).toBe(0);
  });
  it("du lundi au vendredi : le vendredi, dernier jour de validation", () => {
    expect(interestDay([1, 2, 3, 4, 5])).toBe(5);
    expect(interestDay([4, 2])).toBe(4);
  });
  it("sans jour valide : le dimanche", () => {
    expect(interestDay([])).toBe(0);
    expect(interestDay([9])).toBe(0);
  });
});

describe("boostedCost", () => {
  it("un coup de pouce de 50 % divise le prix par deux", () => {
    expect(boostedCost(1000, 50)).toBe(500);
    expect(boostedCost(200, 25)).toBe(150);
  });
  it("sans coup de pouce, le prix ne change pas", () => {
    expect(boostedCost(200, 0)).toBe(200);
    expect(boostedCost(200, -30)).toBe(200);
  });
  it("arrondit la part offerte au point le plus proche", () => {
    expect(boostedCost(5, 50)).toBe(2); // 2,5 offerts -> 3
    expect(boostedCost(3, 25)).toBe(2); // 0,75 offert -> 1
    expect(boostedCost(1, 25)).toBe(1); // 0,25 offert -> 0
  });
  it("les parents n'offrent jamais plus que le maximum, et l'enfant paie au moins 1 point", () => {
    expect(MAX_BOOST).toBe(90);
    expect(boostedCost(1000, 100)).toBe(100);
    expect(boostedCost(1000, 90)).toBe(100);
    expect(boostedCost(1000, 89)).toBe(110);
    expect(boostedCost(1, 90)).toBe(1);
    expect(boostedCost(2, 90)).toBe(1);
  });
});
