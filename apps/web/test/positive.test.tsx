import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { JokerCard } from "../src/pages/KidJokers";
import { MethodSection } from "../src/pages/Method";
import { Timeline } from "../src/pages/Timeline";
import {
  deltaLabel, deltaTone, isJokerEvent, JOKER_CHOICES, jokerPill, jokerText, methodHelp, methodWords, missionsAdvice, positiveMood, ruleCost, ruleHints, tapText,
} from "../src/ui/positive";
import { behaviors, dailyFamily, event, family, jokerEvent, positiveFamily } from "./parent-fixtures";

afterEach(cleanup);

const weeklyPositive = { ...family, positive: true, jokers: 2, jokerPrivilege: "" };

describe("journal en méthode positive", () => {
  it("reconnaît une règle oubliée sans point retiré", () => {
    expect(isJokerEvent({ kind: "penalty", delta: 0 })).toBe(true);
    expect(isJokerEvent({ kind: "penalty", delta: -1 })).toBe(false);
    expect(isJokerEvent({ kind: "bonus", delta: 0 })).toBe(false);
  });
  it("écrit le joker à la place des points", () => {
    expect(deltaLabel({ kind: "penalty", delta: 0 }, 3)).toBe("−1 joker");
    expect(deltaLabel({ kind: "penalty", delta: 0 }, 0)).toBe("noté");
    expect(deltaLabel({ kind: "penalty", delta: -2 }, 3)).toBe("-2");
    expect(deltaLabel({ kind: "bonus", delta: 2 }, 3)).toBe("+2");
    expect(deltaLabel({ kind: "settlement", delta: 0 }, 3)).toBe("0");
  });
  it("colore la ligne : verte, rouge, ou dorée pour un joker", () => {
    expect(deltaTone({ kind: "penalty", delta: 0 })).toBe("joker");
    expect(deltaTone({ kind: "penalty", delta: -1 })).toBe("minus");
    expect(deltaTone({ kind: "bonus", delta: 1 })).toBe("plus");
    expect(deltaTone({ kind: "settlement", delta: 0 })).toBe("plus");
  });
  it("annonce au parent ce qu'il reste après l'appui", () => {
    const joker = { kind: "penalty", delta: 0 } as const;
    expect(tapText("Cris", { kind: "penalty", delta: -2 }, { name: "Léo", jokers: null })).toBe("Cris · -2 pour Léo");
    expect(tapText("Aide", { kind: "bonus", delta: 1 }, { name: "Léo", jokers: { total: 3, left: 3 } })).toBe("Aide · +1 pour Léo");
    expect(tapText("Cris", joker, { name: "Léo", jokers: { total: 3, left: 3 } })).toBe("Cris · un joker en moins pour Léo (il en reste 2)");
    expect(tapText("Cris", joker, { name: "Léo", jokers: { total: 3, left: 1 } })).toBe("Cris · un joker en moins pour Léo (il n'en reste plus)");
    expect(tapText("Cris", joker, { name: "Léo", jokers: { total: 3, left: 0 } })).toBe("Cris · un joker en moins pour Léo (il n'en reste plus)");
    expect(tapText("Cris", joker, { name: "Léo", jokers: { total: 0, left: 0 } })).toBe("Cris · noté pour Léo, aucun point retiré");
    expect(tapText("Cris", joker, { name: "Léo", jokers: undefined })).toBe("Cris · noté pour Léo, aucun point retiré");
  });
  it("dit ce que coûte une règle oubliée", () => {
    expect(ruleCost({ total: 3, left: 0 })).toBe("−1 joker");
    expect(ruleCost({ total: 0, left: 0 })).toBe("noté");
    expect(JOKER_CHOICES).toEqual([0, 1, 2, 3, 5]);
  });
});

describe("mots de la tablette", () => {
  it("encourage toujours, même à zéro", () => {
    expect(positiveMood(0, 10, "journée")).toEqual({ pose: "wave", text: "Une nouvelle journée commence : à toi de jouer !" });
    expect(positiveMood(1, 10, "journée")).toEqual({ pose: "wave", text: "C'est bien parti ! Chaque bonne action te fait gagner des points." });
    expect(positiveMood(4, 10, "journée").text).toBe("Bien joué ! Encore quelques bonnes actions et c'est gagné.");
    expect(positiveMood(8, 10, "semaine")).toEqual({ pose: "cheer", text: "Super semaine, continue !" });
    expect(positiveMood(0, 0, "journée").pose).toBe("wave");
  });
  it("lie les jokers au privilège", () => {
    expect(jokerText({ total: 3, left: 3 }, "l'histoire du soir", true)).toBe("Tu as tes 3 jokers. Garde-en au moins un pour « l'histoire du soir ».");
    expect(jokerText({ total: 3, left: 1 }, " ", true)).toBe("Il te reste 1 joker. Garde-en au moins un pour « ton privilège du soir ».");
    expect(jokerText({ total: 2, left: 2 }, "", false)).toBe("Tu as tes 2 jokers. Garde-en au moins un pour « ton privilège de la semaine ».");
    expect(jokerText({ total: 3, left: 0 }, "l'histoire du soir", true)).toBe("Plus de joker aujourd'hui : pas de « l'histoire du soir » ce soir. Demain, tu repars avec tous tes jokers !");
    expect(jokerText({ total: 3, left: 0 }, "le film", false)).toBe("Plus de joker cette semaine : pas de « le film » cette fois. La semaine prochaine, tu repars avec tous tes jokers !");
  });
  it("résume les jokers sur la fiche parent", () => {
    expect(jokerPill({ total: 3, left: 2 })).toBe("Jokers : 2 / 3");
    expect(jokerPill({ total: 0, left: 0 })).toBeNull();
    expect(jokerPill(null)).toBeNull();
    expect(jokerPill(undefined)).toBeNull();
  });
});

describe("mots des réglages", () => {
  it("explique chaque méthode", () => {
    expect(methodHelp(family)).toBe("Chaque semaine commence avec 50 points : une règle oubliée en retire, une bonne action en rend. La méthode positive valorise plutôt les efforts : la semaine part de zéro et ne fait que monter.");
    expect(methodHelp(positiveFamily)).toBe("Chaque journée part de zéro : les bonnes actions et les missions cochées la font monter jusqu'à 10 points, et plus rien ne les retire. Une règle oubliée coûte un joker sur 3 ; tant qu'il en reste un, « l'histoire du soir » est gardé. Le changement s'applique à la prochaine journée.");
    expect(methodHelp(weeklyPositive)).toContain("« son privilège de la semaine » est gardé");
    expect(methodHelp({ ...positiveFamily, jokers: 0 })).toContain("Une règle oubliée est seulement notée dans le journal. Le changement");
  });
  it("adapte les en-têtes des règles", () => {
    expect(ruleHints(family)).toEqual({ rule: "Un appui = des points en moins pour la semaine", bonus: "Rendent des points, sans dépasser 50 par semaine" });
    expect(ruleHints(positiveFamily)).toEqual({ rule: "Un appui = un joker en moins, jamais de point retiré", bonus: "Font gagner les points de la journée, jusqu'à 10 par jour" });
    expect(ruleHints({ ...positiveFamily, jokers: 0 }).rule).toBe("Un appui = un rappel noté, jamais de point retiré");
  });
  it("prévient quand les bonnes actions ne remplissent pas la période", () => {
    expect(missionsAdvice(behaviors, family)).toBeNull();
    expect(missionsAdvice(behaviors, positiveFamily)).toBe("Journée à 10 points, mais tes bonnes actions n'en rapportent que 1 si chacune est faite une fois : ajoute des missions concrètes ou augmente leurs points.");
    const enough = [{ kind: "bonus", active: true, points: 6 }, { kind: "bonus", active: true, points: 4 }, { kind: "bonus", active: false, points: 9 }, { kind: "rule", active: true, points: 9 }] as const;
    expect(missionsAdvice(enough, positiveFamily)).toBeNull();
    expect(missionsAdvice(enough.slice(1), positiveFamily)).toContain("n'en rapportent que 4");
  });
  it("garde ou gagne : les mots suivent la méthode", () => {
    expect(methodWords(dailyFamily)).toEqual({
      kept: "points gardés", atBilan: "points restants", setting: "Points donnés chaque jour",
      intro: "Chaque jour il reçoit 10 points. Chaque règle oubliée lui en retire.", unlocked: "a 10 points à garder", none: "Aucun point perdu pour l'instant, bravo !",
    });
    expect(methodWords(positiveFamily)).toEqual({
      kept: "points gagnés", atBilan: "points gagnés", setting: "Points à gagner chaque jour",
      intro: "Chaque jour il part de zéro et gagne jusqu'à 10 points avec ses bonnes actions. Rien ne lui en retire.",
      unlocked: "peut gagner jusqu'à 10 points", none: "Tes bonnes actions s'afficheront ici : à toi de jouer !",
    });
  });
});

describe("<JokerCard>", () => {
  it("n'affiche rien hors méthode positive ou sans joker", () => {
    expect(render(<JokerCard jokers={null} privilege="" daily />).container.textContent).toBe("");
    expect(render(<JokerCard jokers={undefined} privilege="" daily />).container.textContent).toBe("");
    expect(render(<JokerCard jokers={{ total: 0, left: 0 }} privilege="" daily />).container.textContent).toBe("");
  });
  it("allume une étoile par joker restant", () => {
    render(<JokerCard jokers={{ total: 3, left: 2 }} privilege="l'histoire du soir" daily />);
    const card = screen.getByRole("region", { name: "Mes jokers" });
    expect(card.className).toBe("k-jokers");
    expect(screen.getByRole("list", { name: "2 sur 3" })).toBeTruthy();
    expect([...card.querySelectorAll("li")].map((li) => li.className)).toEqual(["on", "on", "off"]);
    expect(screen.getByText("Il te reste 2 jokers. Garde-en au moins un pour « l'histoire du soir ».")).toBeTruthy();
  });
  it("dit sans gronder qu'il n'y en a plus", () => {
    render(<JokerCard jokers={{ total: 3, left: 0 }} privilege="" daily={false} />);
    expect(screen.getByRole("region", { name: "Mes jokers" }).className).toBe("k-jokers out");
    expect(document.querySelectorAll("li.off")).toHaveLength(3);
    expect(screen.getByText(/La semaine prochaine, tu repars avec tous tes jokers/)).toBeTruthy();
  });
});

describe("<Timeline> en méthode positive", () => {
  it("montre le joker à la place d'un zéro", () => {
    render(<Timeline events={[jokerEvent(), event({ id: "e2", kind: "bonus", delta: 2, label: "Aide" })]} openWeekId="w1" jokers={3} />);
    const cost = screen.getByText("−1 joker");
    expect(cost.className).toBe("d joker");
    expect(screen.getByText("+2").className).toBe("d plus");
    cleanup();
    render(<Timeline events={[jokerEvent()]} openWeekId="w1" jokers={0} />);
    expect(screen.getByText("noté")).toBeTruthy();
  });
});

describe("<MethodSection>", () => {
  it("ne montre les jokers qu'en méthode positive", () => {
    render(<MethodSection preview={family} setForm={() => undefined} />);
    expect(screen.getByRole("heading", { name: "La méthode" })).toBeTruthy();
    expect((screen.getByLabelText(/Comment les points se gagnent/) as HTMLSelectElement).value).toBe("classic");
    expect(screen.queryByLabelText(/Jokers par/)).toBeNull();
    expect(screen.getByText(/Chaque semaine commence avec 50 points/)).toBeTruthy();
  });
  it("propose les jokers et le privilège, et garde un nombre hors liste", () => {
    render(<MethodSection preview={{ ...positiveFamily, jokers: 4 }} setForm={() => undefined} />);
    const jokers = screen.getByLabelText(/Jokers par journée/) as HTMLSelectElement;
    expect([...jokers.options].map((o) => o.textContent)).toEqual(["Pas de joker : la règle oubliée est seulement notée", "1 joker", "2 jokers", "3 jokers", "4 jokers", "5 jokers"]);
    expect(jokers.value).toBe("4");
    const privilege = screen.getByLabelText(/Privilège gardé/) as HTMLInputElement;
    expect([privilege.value, privilege.placeholder, privilege.maxLength]).toEqual(["l'histoire du soir", "Ex. l'histoire du soir, 15 minutes d'écran", 80]);
    cleanup();
    render(<MethodSection preview={{ ...weeklyPositive, jokers: 0 }} setForm={() => undefined} />);
    expect(screen.getByLabelText(/Jokers par semaine/)).toBeTruthy();
    expect(screen.queryByLabelText(/Privilège gardé/)).toBeNull();
    cleanup();
    render(<MethodSection preview={weeklyPositive} setForm={() => undefined} />);
    expect((screen.getByLabelText(/Privilège gardé/) as HTMLInputElement).placeholder).toBe("Ex. le film du samedi");
  });
});
