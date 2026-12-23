import { describe, expect, it } from "vitest";
import { HERO_KINDS, monsterAt } from "@objectif-enfant/core";
import type { Hero } from "../src/data/types";
import { evolutionNews, fightStatus, HERO_WORDS, heroMood, heroSheet, monsterName } from "../src/ui/hero";

const hero = (extra: Partial<Hero> = {}): Hero => ({ kind: "ninja", name: "Kaze", victories: 0, fullness: 80, energy: 100, sleeping: false, sleepLeftMs: 0, ...extra });

describe("les mots du héros", () => {
  it("chaque personnage a cinq titres et dix techniques différentes", () => {
    for (const kind of HERO_KINDS) {
      expect(HERO_WORDS[kind].titles).toHaveLength(5);
      expect(new Set(HERO_WORDS[kind].skills).size).toBe(10);
    }
  });
  it("nomme les monstres selon leur monde", () => {
    expect([0, 6, 12, 18, 4, 24].map((r) => monsterName(monsterAt(r)))).toEqual([
      "Gloutongelée de la forêt", "Croc-de-nuit des glaces", "Champi-grognon du volcan", "Hurlevent de la brume", "Roi Golem de la forêt", "Roi Golem des ruines",
    ]);
  });
  it("tire la fiche de l'expérience", () => {
    const start = heroSheet("ninja", 0);
    expect(start).toMatchObject({ level: 1, stage: 1, title: "Apprenti de l'ombre", strength: 10, best: "Coup éclair", next: { title: "Ninja du clan rouge", level: 3, points: 60 } });
    expect(start.skills.filter((s) => s.known)).toHaveLength(1);
    expect(heroSheet("knight", 70)).toMatchObject({ level: 3, stage: 2, best: "Garde de fer", next: { level: 5, points: 130 } });
    expect(heroSheet("fairy", 5000)).toMatchObject({ stage: 5, title: "Reine de l'aurore", best: "Lumière éternelle", next: null });
  });
  it("dit ce qui manque pour combattre", () => {
    expect(fightStatus(hero(), 0)).toEqual({ ready: true, text: "Un adversaire t'attend au bord du chemin." });
    expect(fightStatus(hero({ victories: 4 }), 20)).toEqual({ ready: true, text: "Un chef barre la route !" });
    expect(fightStatus(hero({ victories: 2 }), 9)).toEqual({ ready: false, text: "Encore trop fort ! Gagne 1 point pour pouvoir l'affronter." });
    expect(fightStatus(hero({ sleeping: true }), 0).text).toContain("reprend des forces");
    expect(fightStatus(hero({ fullness: 5 }), 0).text).toContain("Trop faim");
    expect(fightStatus(hero({ energy: 5 }), 0).text).toContain("énergie");
  });
  it("décrit son humeur", () => {
    expect(heroMood(hero())).toBe("En pleine forme !");
    expect(heroMood(hero({ fullness: 40 }))).toBe("Un petit creux");
    expect(heroMood(hero({ fullness: 4 }))).toBe("Un ventre qui gargouille…");
    expect(heroMood(hero({ energy: 4 }))).toBe("Grosse fatigue, une sieste ferait du bien");
    expect(heroMood(hero({ sleeping: true, sleepLeftMs: 61_000 }))).toBe("Encore 2 minutes de sommeil");
  });
  it("annonce les techniques et la nouvelle apparence", () => {
    expect(evolutionNews("ninja", 1, 20)).toBeNull();
    expect(evolutionNews("ninja", 1, 25)).toEqual({ evolved: false, title: "Apprenti de l'ombre", skills: ["Pas de l'ombre"] });
    expect(evolutionNews("ninja", 1, 60)).toEqual({ evolved: true, title: "Ninja du clan rouge", skills: ["Pas de l'ombre", "Pluie d'étoiles"] });
  });
});
