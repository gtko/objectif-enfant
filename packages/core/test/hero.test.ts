import { describe, expect, it } from "vitest";
import {
  feedHero, fightHp, fightRefusal, heroAt, heroStage, heroStrength, HUNGER_MS, isHeroKind, monsterAt, newHero, REST_MS, skillDamage, skillsKnown,
  SLEEP_MS, sleepHero, sleepLeftMs, wakeHero, winFight, type HeroState,
} from "../src/hero";

const T = 1_800_000_000_000;
const hero = (extra: Partial<HeroState> = {}): HeroState => ({ ...newHero(T), ...extra });

describe("évolution", () => {
  it("reconnaît les quatre personnages", () => {
    expect(["ninja", "knight", "wizard", "fairy"].every(isHeroKind)).toBe(true);
    expect(isHeroKind("pirate")).toBe(false);
  });
  it("change d'apparence aux niveaux 1, 3, 5, 7 et 10", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 9, 10, 40].map(heroStage)).toEqual([1, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
  });
  it("apprend une technique par niveau, dix au plus", () => {
    expect([0, 1, 2.9, 9, 10, 15].map(skillsKnown)).toEqual([1, 1, 2, 9, 10, 10]);
  });
  it("chaque point gagné rend plus fort, et les techniques encore plus", () => {
    expect([-5, 0, 1, 25.8].map(heroStrength)).toEqual([10, 10, 11, 35]);
    expect(skillDamage(0)).toBe(30);
    expect(skillDamage(25)).toBe(35 * 4);
    expect(skillDamage(1200)).toBe(1210 * 12);
  });
});

describe("monstres", () => {
  it("demandent de plus en plus d'expérience, le cinquième est un chef", () => {
    expect(monsterAt(0)).toEqual({ rank: 0, kind: "slime", boss: false, world: 0, hp: 180, needXp: 0 });
    expect(monsterAt(3)).toEqual({ rank: 3, kind: "ghost", boss: false, world: 0, hp: 25 * 18, needXp: 15 });
    expect(monsterAt(4)).toEqual({ rank: 4, kind: "golem", boss: true, world: 0, hp: 30 * 30, needXp: 20 });
    expect(monsterAt(6)).toMatchObject({ kind: "bat", boss: false, world: 1, needXp: 30 });
    expect(monsterAt(-2)).toEqual(monsterAt(0));
    expect(monsterAt(1.7)).toEqual(monsterAt(1));
  });
});

describe("fightHp", () => {
  it("garde au moins huit coups face à un héros très fort", () => {
    expect(fightHp(monsterAt(0), 0)).toBe(180);
    expect(fightHp(monsterAt(0), 13)).toBe(184);
    expect(fightHp(monsterAt(0), 130)).toBe(140 * 8);
  });
});

describe("le temps qui passe", () => {
  it("part en forme, avec un petit creux", () => {
    expect(newHero(T)).toEqual({ victories: 0, fullness: 60, energy: 100, sleeping: false, updatedAt: T });
  });
  it("donne faim et repose doucement", () => {
    expect(heroAt(hero({ energy: 40 }), T + 10 * HUNGER_MS)).toEqual({ victories: 0, fullness: 50, energy: 40 + (10 * HUNGER_MS) / REST_MS, sleeping: false, updatedAt: T + 10 * HUNGER_MS });
    expect(heroAt(hero(), T + 1000 * HUNGER_MS)).toMatchObject({ fullness: 0, energy: 100 });
  });
  it("dort, puis se réveille tout seul", () => {
    const asleep = hero({ energy: 50, sleeping: true });
    expect(sleepLeftMs(asleep)).toBe(50 * SLEEP_MS);
    expect(heroAt(asleep, T + 49 * SLEEP_MS)).toMatchObject({ energy: 99, sleeping: true });
    expect(heroAt(asleep, T + 50 * SLEEP_MS)).toMatchObject({ energy: 100, sleeping: false });
    expect(sleepLeftMs(hero({ energy: 50 }))).toBe(0);
  });
  it("ne recule pas si l'horloge recule", () => {
    expect(heroAt(hero({ energy: 40 }), T - 5000)).toEqual(hero({ energy: 40 }));
  });
});

describe("s'occuper du héros", () => {
  it("le nourrit jusqu'à ce qu'il n'ait plus faim", () => {
    expect(feedHero(hero(), T)).toEqual({ ok: true, state: hero({ fullness: 85 }) });
    expect(feedHero(hero({ fullness: 95 }), T)).toEqual({ ok: true, state: hero({ fullness: 100 }) });
    expect(feedHero(hero({ fullness: 96 }), T)).toEqual({ ok: false, why: "full" });
    expect(feedHero(hero({ energy: 10, sleeping: true }), T)).toEqual({ ok: false, why: "asleep" });
  });
  it("le couche s'il est fatigué et le réveille quand on veut", () => {
    expect(sleepHero(hero(), T)).toEqual({ ok: false, why: "rested" });
    expect(sleepHero(hero({ energy: 99 }), T)).toEqual({ ok: true, state: hero({ energy: 99, sleeping: true }) });
    expect(wakeHero(hero({ energy: 30, sleeping: true }), T)).toEqual({ ok: true, state: hero({ energy: 30 }) });
  });
});

describe("combattre", () => {
  it("dit ce qui empêche le combat", () => {
    expect(fightRefusal(hero(), 0)).toBeNull();
    expect(fightRefusal(hero({ energy: 20, fullness: 20 }), 0)).toBeNull();
    expect(fightRefusal(hero({ energy: 19 }), 0)).toBe("tired");
    expect(fightRefusal(hero({ fullness: 19 }), 0)).toBe("hungry");
    expect(fightRefusal(hero({ sleeping: true }), 0)).toBe("asleep");
    expect(fightRefusal(hero({ victories: 2 }), 9)).toBe("too-strong");
    expect(fightRefusal(hero({ victories: 2 }), 10)).toBeNull();
  });
  it("compte la victoire une seule fois et fatigue le héros", () => {
    const won = winFight(hero(), { rank: 0, xp: 0, now: T });
    expect(won).toEqual({ ok: true, state: hero({ victories: 1, energy: 80 }) });
    expect(winFight(hero({ victories: 1 }), { rank: 0, xp: 50, now: T })).toEqual({ ok: false, why: "already-won" });
    expect(winFight(hero({ energy: 5 }), { rank: 0, xp: 0, now: T })).toEqual({ ok: false, why: "tired" });
  });
});
