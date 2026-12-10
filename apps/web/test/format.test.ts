import { describe, expect, it } from "vitest";
import { afford, boughtThisWeek, byTier, capitalize, comeBack, countdown, goalText, limitLabel, rewardLock, shopAdvice, streakReady, streakText, TIER_WORDS, interestOn, interestWhen, plural, pointsValue, priceOf, relativeTime, rhythmWords, savingsTip, waitCount, waitText } from "../src/ui/format";
import type { Family, Redemption } from "../src/data/types";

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

  it("donne le prix d'une récompense, coup de pouce des parents déduit", () => {
    expect(priceOf({ costPoints: 1000, boostPercent: 50 })).toBe(500);
    expect(priceOf({ costPoints: 200, boostPercent: 0 })).toBe(200);
  });
});

describe("intérêts sur l'épargne", () => {
  const daily: Family = { id: "f", name: "Martin", timezone: "Europe/Paris", periodPoints: 10, centsPerPoint: 5, currency: "EUR", settleDays: [0, 1, 2, 3, 4, 5, 6], settleHour: 20, interestPercent: 5, streakBonus: 0 };
  const weekly: Family = { ...daily, periodPoints: 50, settleDays: [5], settleHour: 18 };
  // jeudi 10 décembre 2026, midi à Paris : le dernier versement date du dimanche 6 à 20 h
  const THURSDAY = Date.parse("2026-12-10T11:00:00Z");
  const bought = (createdAt: string, status: Redemption["status"] = "pending"): Redemption =>
    ({ id: "r", childId: "c1", rewardId: null, title: "Film", emoji: "🍿", costPoints: 40, status, createdAt: Date.parse(createdAt) });

  it("dit quand les intérêts tombent et combien une cagnotte rapporte", () => {
    expect(interestWhen(daily)).toBe("dimanche à 20 h");
    expect(interestWhen(weekly)).toBe("vendredi à 18 h");
    expect(interestOn(200, daily)).toBe(10);
    expect(interestOn(5000, daily)).toBe(70);
    expect(interestOn(5000, weekly)).toBe(50);
    expect(interestOn(200, { ...daily, interestPercent: 0 })).toBe(0);
  });

  it("repère un achat fait depuis le dernier versement, sauf s'il a été annulé", () => {
    expect(boughtThisWeek([], daily, THURSDAY)).toBe(false);
    expect(boughtThisWeek([bought("2026-12-08T10:00:00Z")], daily, THURSDAY)).toBe(true);
    expect(boughtThisWeek([bought("2026-12-08T10:00:00Z", "delivered")], daily, THURSDAY)).toBe(true);
    expect(boughtThisWeek([bought("2026-12-08T10:00:00Z", "cancelled")], daily, THURSDAY)).toBe(false);
    expect(boughtThisWeek([bought("2026-12-06T18:00:00Z")], daily, THURSDAY)).toBe(false);
    // famille hebdomadaire : la semaine d'intérêts part du vendredi 4 à 18 h
    expect(boughtThisWeek([bought("2026-12-06T18:00:00Z")], weekly, THURSDAY)).toBe(true);
  });

  it("encourage l'enfant à garder sa cagnotte", () => {
    const tip = (wallet: number, redemptions: Redemption[] = [], family = daily) => savingsTip({ family, child: { wallet }, redemptions }, THURSDAY);
    expect(tip(200)).toBe("Si tu n'achètes rien d'ici dimanche à 20 h, ta cagnotte gagne au moins 10 points d'intérêts.");
    expect(tip(10)).toBe("Si tu n'achètes rien d'ici dimanche à 20 h, ta cagnotte gagne au moins 1 point d'intérêts.");
    expect(tip(5)).toBe("Garde tes points : chaque dimanche à 20 h, ta cagnotte grossit de 5 % si tu n'as rien acheté.");
    expect(tip(200, [bought("2026-12-08T10:00:00Z")])).toBe("Tu as fait un achat cette semaine : pas d'intérêts dimanche à 20 h. Garde ta cagnotte la semaine prochaine pour la faire grossir !");
    expect(tip(200, [], { ...daily, interestPercent: 0 })).toBeNull();
    expect(savingsTip({ family: { ...daily, interestPercent: 0 }, child: { wallet: 200 }, redemptions: [] })).toBeNull();
  });
});

describe("limite d'achat d'une récompense", () => {
  const DAY = 86_400_000;
  const T0 = Date.UTC(2026, 11, 10, 18, 0);
  const film = { id: "film", cooldownDays: 7 };
  const buy = (rewardId: string | null, createdAt: number, status: Redemption["status"] = "pending"): Redemption =>
    ({ id: `${rewardId}-${createdAt}`, childId: "c1", rewardId, title: "Soirée film", emoji: "🍿", costPoints: 40, status, createdAt });

  it("dit la limite en clair", () => {
    expect(limitLabel(1)).toBe("1 fois par jour");
    expect(limitLabel(7)).toBe("1 fois par semaine");
    expect(limitLabel(14)).toBe("1 fois toutes les 2 semaines");
    expect(limitLabel(30)).toBe("1 fois par mois");
    expect(limitLabel(3)).toBe("1 fois tous les 3 jours");
  });

  it("bloque la récompense jusqu'à la fin du délai après le dernier achat non annulé", () => {
    expect(rewardLock(film, [], T0)).toBeNull();
    expect(rewardLock(film, [buy("film", T0 - DAY)], T0)).toBe(T0 + 6 * DAY);
    expect(rewardLock(film, [buy("film", T0 - 9 * DAY), buy("film", T0 - 2 * DAY, "delivered"), buy("film", T0 - 5 * DAY)], T0)).toBe(T0 + 5 * DAY);
    expect(rewardLock(film, [buy("film", T0 - 7 * DAY)], T0)).toBeNull();
    expect(rewardLock(film, [buy("film", T0 - DAY, "cancelled")], T0)).toBeNull();
    expect(rewardLock(film, [buy("autre", T0 - DAY), buy(null, T0 - DAY)], T0)).toBeNull();
    expect(rewardLock({ id: "film", cooldownDays: 0 }, [buy("film", T0 - 1000)], T0)).toBeNull();
    // sans date fournie, l'horloge du moment sert de repère
    expect(rewardLock(film, [buy("film", Date.now() - DAY)])).toBeGreaterThan(Date.now());
  });

  it("annonce l'attente en jours, puis en heures le dernier jour", () => {
    expect(comeBack(T0 + 7 * DAY, T0)).toBe("dans 7 jours");
    expect(comeBack(T0 + 2 * DAY + 1, T0)).toBe("dans 3 jours");
    expect(comeBack(T0 + DAY, T0)).toBe("dans 1 jour");
    expect(comeBack(T0 + DAY - 60_000, T0)).toBe("dans 23 heures et 59 min");
    expect(comeBack(T0 + 20 * 60_000, T0)).toBe("dans 20 min");
    expect(comeBack(Date.now() + 3 * DAY + 5000)).toBe("dans 4 jours");
  });
});

describe("boutique en trois vitesses", () => {
  const daily = { periodPoints: 10, settleDays: [0, 1, 2, 3, 4, 5, 6] };
  const weekly = { periodPoints: 50, settleDays: [5] };
  const r = (id: string, costPoints: number, boostPercent = 0, active = true) => ({ id, costPoints, boostPercent, active });

  it("range les récompenses de la plus rapide à la plus longue, au prix payé par l'enfant", () => {
    const groups = byTier([r("robux", 200), r("repas", 30), r("film", 40), r("velo", 400, 75), r("jeu", 150)], daily);
    expect(groups.map((g) => [g.tier, g.rewards.map((x) => x.id)])).toEqual([
      ["quick", ["repas"]],
      ["medium", ["film", "velo"]],
      ["big", ["robux", "jeu"]],
    ]);
    // au rythme hebdomadaire (50 points), 30 points ne sont plus un petit plaisir
    expect(byTier([r("repas", 30), r("bonbon", 21)], weekly).map((g) => [g.tier, g.rewards.length])).toEqual([["quick", 1], ["medium", 1]]);
    expect(byTier([], daily)).toEqual([]);
    expect(Object.keys(TIER_WORDS)).toEqual(["quick", "medium", "big"]);
  });

  it("conseille le parent sur la vitesse qui manque", () => {
    expect(shopAdvice([r("a", 30), r("b", 100), r("c", 300)], daily)).toBeNull();
    expect(shopAdvice([], daily)).toBeNull();
    expect(shopAdvice([r("a", 30, 0, false)], daily)).toBeNull();
    expect(shopAdvice([r("b", 100), r("c", 300)], daily)).toBe("Il manque un petit plaisir à 30 pts ou moins, gagné en 3 jours : c'est lui qui garde la motivation au quotidien.");
    expect(shopAdvice([r("a", 30, 0, false), r("b", 100), r("c", 300)], daily)).toContain("petit plaisir à 30 pts");
    expect(shopAdvice([r("a", 30), r("c", 300)], daily)).toBe("Il manque une récompense entre 31 et 140 pts, à gagner en une ou deux semaines.");
    expect(shopAdvice([r("a", 30), r("b", 100)], daily)).toBe("Il manque un grand projet à plus de 140 pts, pour apprendre à épargner.");
    expect(shopAdvice([r("b", 100)], weekly)).toContain("petit plaisir à 21 pts");
  });

  it("dit ce qu'il reste avant l'objectif", () => {
    expect(goalText(200, 60, daily)).toBe("encore 140 pts, environ 14 jours");
    expect(goalText(200, 60, weekly)).toBe("encore 140 pts, environ 3 semaines");
    expect(goalText(200, 200, daily)).toBe("Ça y est, tu peux l'avoir !");
    expect(goalText(200, 260, daily)).toBe("Ça y est, tu peux l'avoir !");
  });
});

describe("série de la semaine", () => {
  const WHEN = "dimanche à 20 h";
  it("n'est proposée que si les points se valident au moins 5 jours par semaine", () => {
    expect(streakReady({ settleDays: [0, 1, 2, 3, 4, 5, 6] })).toBe(true);
    expect(streakReady({ settleDays: [1, 2, 3, 4, 5] })).toBe(true);
    expect(streakReady({ settleDays: [5] })).toBe(false);
  });
  it("encourage l'enfant selon ses journées", () => {
    expect(streakText({ bonus: 10, days: [], alive: true }, WHEN)).toBe("Réussis 5 journées sur 7 cette semaine pour gagner 10 points bonus dimanche à 20 h.");
    expect(streakText({ bonus: 10, days: [false], alive: true }, WHEN)).toBe("Réussis 5 journées sur 7 cette semaine pour gagner 10 points bonus dimanche à 20 h.");
    expect(streakText({ bonus: 10, days: [true], alive: true }, WHEN)).toBe("1 bonne journée cette semaine. Garde le rythme : 10 points bonus dimanche à 20 h !");
    expect(streakText({ bonus: 1, days: [true, false, true, true], alive: true }, WHEN)).toBe("3 bonnes journées cette semaine. Garde le rythme : 1 point bonus dimanche à 20 h !");
    expect(streakText({ bonus: 10, days: [false, false, false, true], alive: false }, WHEN)).toBe("Série manquée cette semaine. Une nouvelle série repart dimanche à 20 h !");
  });
});

