import { describe, expect, it } from "vitest";
import { spawnBoss, spawnHerd } from "../src/ui/street/bestiaire/rules";
import { bossOf, speciesOf } from "../src/ui/street/bestiaire/species";
import { type Act, FRESH, type Save } from "../src/ui/street/quest";
import { canGather } from "../src/ui/street/recolte/gather";
import { addTo, ROOM } from "../src/ui/street/recolte/bag";
import { resourceOf } from "../src/ui/street/recolte/catalogue";
import { LEVELS } from "../src/ui/street/missions";
import { goodOf } from "../src/ui/street/shop";
import { QUESTS_2, SCENES_2 } from "../src/ui/street/tale/chapter2";
import { QUESTS_3, SCENES_3 } from "../src/ui/street/tale/chapter3";
import { QUESTS_4, SCENES_4 } from "../src/ui/street/tale/chapter4";
import { QUESTS_5, SCENES_5 } from "../src/ui/street/tale/chapter5";
import { QUESTS_6, SCENES_6 } from "../src/ui/street/tale/chapter6";
import { QUESTS_7, SCENES_7 } from "../src/ui/street/tale/chapter7";
import { QUESTS_8, SCENES_8 } from "../src/ui/street/tale/chapter8";
import { QUESTS_9, SCENES_9 } from "../src/ui/street/tale/chapter9";
import { QUESTS_10, SCENES_10 } from "../src/ui/street/tale/chapter10";
import { rides, steedOf } from "../src/ui/street/wild/mount";
import { DEPART } from "../src/ui/street/hero";
import { CHAPTERS, ERRANDS, QUESTS } from "../src/ui/street/tale/chapters";
import { ON_CHILD, ON_LEFT, ON_RIGHT, SEATS } from "../src/ui/street/tale/framing";
import { defeat, isFull, land, reap } from "../src/ui/street/tale/gains";
import { inClearing, PLACES, reached } from "../src/ui/street/tale/places";
import { extraHearts, extraPower, levelOf, shareOf, STEPS, TOP, XP } from "../src/ui/street/tale/ranks";
import { SCENES } from "../src/ui/street/tale/scenes";
import { script } from "../src/ui/street/tale/script";
import { achieve, act, advance, bridgeStands, cityStands, frescoShines, isChore, isGloomy, isNight, litFlames, lostChild, meet, nextTrack, questNow, sailsTurn, sceneNow, stepNow } from "../src/ui/street/tale/story";

const den = { x: 0, z: 0, r: 12, boxes: [], floor: () => 0 };
/** Écoute l'habitant jusqu'au bout, en répondant juste. */
function listen(save: Save): Save {
  const step = stepNow(save);
  if (step?.do !== "talk") throw new Error("personne à qui parler");
  let turn = meet(save, step.who);
  for (let i = 0; i < 9 && turn.line; i++) {
    const next: Act = turn.line.choices.some((c) => c.act.do === "solve") ? { do: "solve", rank: step.riddle?.[save.level][2] ?? 0 } : (turn.line.choices[0]?.act ?? { do: "close" });
    if (next.do === "close") break;
    turn = act(turn.save, next);
  }
  return turn.save;
}
/** Fait l'étape en cours comme un enfant le ferait. */
function live(save: Save): Save {
  const step = stepNow(save);
  if (!step) return save;
  if (step.do === "talk") return listen(save);
  if (step.do === "gather") return reap(save, step.id, 1);
  if (step.do === "fish") return land(save, { fish: "gardon", cm: 12 });
  if (step.do === "beat") return defeat(save, { ...(spawnHerd(den, step.id, 1)[0] as ReturnType<typeof spawnHerd>[number]), hp: 0, mode: "gone" }, 3);
  return advance(save);
}

describe("les chapitres", () => {
  it("se joue du début à la fin dans les trois classes, sans jamais bloquer", () => {
    for (const level of LEVELS) {
      let save: Save = { ...FRESH, level };
      const met = new Set<string>();
      for (let i = 0; i < 700 && questNow(save); i++) {
        const step = stepNow(save), scene = sceneNow(save);
        if (scene) met.add(scene);
        if (step?.do === "gather") expect(canGather(resourceOf(step.id) as NonNullable<ReturnType<typeof resourceOf>>, levelOf(save.xp)), step.id).toBe(true);
        const next = live(save);
        expect(next, `${save.tale}-${save.stage}`).not.toEqual(save);
        save = next;
      }
      expect(save).toMatchObject({ tale: QUESTS.length, stage: 0, worn: { weapon: "brillelame" } });
      expect([...met].sort()).toEqual(Object.keys(SCENES).sort());
      expect(save.coins).toBeGreaterThanOrEqual(QUESTS.reduce((sum, q) => sum + q.coins, 0));
      expect([advance(save), stepNow(save), sceneNow(save)]).toEqual([save, undefined, null]);
      // La suite ne demande jamais une plante encore trop difficile pour lui.
      for (const { chore } of ERRANDS) if (chore.do === "gather") expect(resourceOf(chore.id)?.level, chore.id).toBeLessThanOrEqual(levelOf(save.xp));
    }
  });
  it("chaque quête est complète : lieux, chefs et cadeaux existent", () => {
    for (const quest of QUESTS) {
      expect(CHAPTERS[quest.chapter - 1]).toBeTruthy();
      if (quest.gift) expect(goodOf(quest.gift)?.gift).toBe(true);
      for (const step of quest.steps) {
        if (step.do === "go") expect(PLACES[step.place]).toBeDefined();
        if (step.do === "boss") expect([bossOf(step.id)?.id, PLACES[step.place].den]).toEqual([step.id, true]);
        if (step.do === "talk" && step.riddle) for (const level of LEVELS) expect(new Set(step.riddle[level][1]).size).toBe(3);
      }
    }
    expect(script().length).toBeGreaterThan(170);
  });
  it("une erreur encourage, garde la question sous les yeux, et on recommence", () => {
    const save: Save = { ...FRESH, stage: 3, bag: { ble: 6 } }, wrong = act(save, { do: "solve", rank: 0 });
    expect(wrong).toMatchObject({ event: "wrong", save: { slip: true, stage: 3 }, line: { voice: "baker-again", recall: "Il me faut 10 épis en tout. J'en ai 6. Combien m'en manque-t-il ?" } });
    const right = act(wrong.save, { do: "solve", rank: 1 });
    expect(right).toMatchObject({ event: "quest", save: { tale: 1, stage: 0, bag: {} }, line: { voice: "pain-3-thanks" } });
  });
  it("les Flammes et les couleurs suivent l'histoire", () => {
    const at = (tale: number, stage = 0): Save => ({ ...FRESH, tale, stage });
    expect([at(0), at(3, 1), at(3, 2), at(5), at(6)].map((save) => isGloomy(save, PLACES.flamme))).toEqual([false, false, true, true, false]);
    expect([at(0), at(3, 2), at(5), at(6), at(11)].map(litFlames)).toEqual(["all", [], [], ["valdore"], ["valdore", "mouette"]]);
    // Après Valdoré, la prairie retrouve ses couleurs avec Port-Mouette ; la forêt attend encore.
    const wood = { x: -40, z: 460 };
    expect([isGloomy(at(6), PLACES.port), isGloomy(at(11), PLACES.port), isGloomy(at(11), wood)]).toEqual([true, false, true]);
  });
  it("le moulin reste bloqué jusqu'au pardon du roi des gelées", () => {
    const roi = QUESTS.findIndex((q) => q.id === "roi"), ami = QUESTS_2.find((q) => q.id === "roi")?.steps.findIndex((s) => s.do === "scene" && s.id === "ami") ?? 0, at = (tale: number, stage = 0): Save => ({ ...FRESH, tale, stage });
    expect([at(2), at(6), at(roi, ami), at(roi, ami + 1), at(roi + 1)].map(sailsTurn)).toEqual([true, false, false, true, true]);
    expect(Object.keys({ ...SCENES_2, ...SCENES_3, ...SCENES_4 }).every((id) => id in SCENES)).toBe(true);
  });
  it("la forêt retrouve ses couleurs avec la Flamme de Lanterne-les-Bois", () => {
    const done = QUESTS.indexOf(QUESTS_4.at(-1) as (typeof QUESTS)[number]) + 1, at = (tale: number): Save => ({ ...FRESH, tale });
    expect([litFlames(at(done - 1)), litFlames(at(done))]).toEqual([["valdore", "mouette"], ["valdore", "mouette", "lanterne"]]);
    expect([isGloomy(at(done - 1), PLACES.lanterne), isGloomy(at(done), PLACES.lanterne)]).toEqual([true, false]);
  });
  it("le pont coulé ne se relève qu'à la fin de la mission des planches", () => {
    const planks = QUESTS.findIndex((q) => q.id === "planches"), at = (tale: number): Save => ({ ...FRESH, tale });
    expect([at(0), at(planks), at(planks + 1), at(QUESTS.length)].map(bridgeStands)).toEqual([false, false, true, true]);
    expect(QUESTS_5.map((q) => q.id)).toEqual(["marais", "filets", "planches", "grenouille"]);
    expect(Object.keys({ ...SCENES_5, ...SCENES_6 }).every((id) => id in SCENES)).toBe(true);
  });
  it("le marais retrouve ses couleurs quand Roseline demande pardon à Ortie", () => {
    const done = QUESTS.indexOf(QUESTS_6.at(-1) as (typeof QUESTS)[number]) + 1, at = (tale: number): Save => ({ ...FRESH, tale });
    expect([litFlames(at(done - 1)), litFlames(at(done))].map((lit) => lit.includes("roseline"))).toEqual([false, true]);
    expect([isGloomy(at(done - 1), PLACES.roseline), isGloomy(at(done), PLACES.roseline)]).toEqual([true, false]);
    expect([isGloomy(at(done - 1), PLACES.pontbrume), isGloomy(at(done), PLACES.pontbrume)]).toEqual([true, false]);
  });
  it("la ville du roi Aurèle ne sort du sable qu'une fois son gardien réveillé", () => {
    const tale = QUESTS.findIndex((q) => q.id === "gardien"), stage = QUESTS_8.at(-1)?.steps.findIndex((s) => s.do === "scene" && s.id === "ville") ?? 0, at = (t: number, s = 0): boolean => cityStands({ ...FRESH, tale: t, stage: s });
    expect([at(0), at(tale, stage), at(tale, stage + 1), at(tale + 1)]).toEqual([false, false, true, true]);
    expect(Object.keys({ ...SCENES_7, ...SCENES_8 }).every((id) => id in SCENES)).toBe(true);
    expect(QUESTS_7.map((q) => q.id)).toEqual(["desert", "puits", "clochettes", "scorpion"]);
  });
  it("la fresque du temple reste pâle jusqu'au clair de lune", () => {
    const tale = QUESTS.findIndex((q) => q.id === "souvenir");
    expect([tale, tale + 1].map((t) => frescoShines({ ...FRESH, tale: t }))).toEqual([false, true]);
  });
  it("la dernière Flamme rallumée rend ses couleurs à tout le royaume, et le roi vient à la fête", () => {
    const over: Save = { ...FRESH, tale: QUESTS.length };
    expect(Object.values(PLACES).filter((p) => isGloomy(over, p))).toEqual([]);
    expect(litFlames(over)).toEqual(["valdore", "mouette", "lanterne", "roseline", "soleilune", "givre"]);
    expect([QUESTS_9.length, QUESTS_10.at(-1)?.steps.at(-1)]).toEqual([4, { do: "scene", id: "fete" }]);
    expect(Object.keys({ ...SCENES_9, ...SCENES_10 }).every((id) => id in SCENES)).toBe(true);
    expect(SCENES_10.fete.beast[0]).toBe("aurele");
  });
  it("Flocon porte le héros dehors, mais jamais pendant un combat ou une conversation", () => {
    const save: Save = { ...FRESH, worn: { mount: "flocon" } }, free = { wild: true, fighting: false, busy: false };
    expect([rides(save, free), rides(FRESH, free), rides(save, { ...free, wild: false }), rides(save, { ...free, fighting: true }), rides(save, { ...free, busy: true })]).toEqual([true, false, false, false, false]);
    expect([0, 2, 9].map((speed) => steedOf({ ...DEPART, speed }).mode)).toEqual(["daze", "chase", "flee"]);
  });
  it("le désert retrouve ses couleurs avec la Flamme de Soleilune", () => {
    const done = QUESTS.findIndex((q) => q.id === "gardien") + 1, at = (tale: number): Save => ({ ...FRESH, tale });
    expect([litFlames(at(done - 1)), litFlames(at(done))].map((lit) => lit.includes("soleilune"))).toEqual([false, true]);
    expect([isGloomy(at(done - 1), PLACES.oasis), isGloomy(at(done), PLACES.oasis)]).toEqual([true, false]);
  });
  it("Pipo disparaît, la nuit tombe sur la forêt, puis tout revient", () => {
    const at = (id: string): Save => ({ ...FRESH, tale: QUESTS.findIndex((q) => q.id === id) }), after: Save = { ...FRESH, tale: QUESTS.length };
    expect([at("noir"), at("recherche"), at("reine"), after].map(lostChild)).toEqual(["pipo", "pipo", "pipo", null]);
    expect([at("noir"), at("recherche"), at("reine"), after].map((save) => isNight(save, PLACES.lanterne))).toEqual([false, true, true, false]);
    expect(isNight(at("recherche"), PLACES.port)).toBe(false);
  });
  it("Roussette guide sur la piste, et les gros plans visent bien les places", () => {
    expect(QUESTS_3.flatMap((q) => q.steps).filter((s) => s.do === "go" && s.fox)).toHaveLength(3);
    expect(QUESTS_7.flatMap((q) => q.steps).filter((s) => s.do === "go" && s.fox)).toHaveLength(3);
    for (const [shot, seat] of [[ON_LEFT, SEATS.left], [ON_RIGHT, SEATS.right], [ON_CHILD, SEATS.child]] as const) expect([shot.from[3], shot.from[5]]).toEqual([...seat]);
  });
});

describe("parler pendant l'histoire", () => {
  it("celui qui a demandé un travail le rappelle ; les autres disent bonjour", () => {
    const work: Save = { ...FRESH, stage: 2 };
    expect(meet(work, "baker").line?.voice).toBe("pain-1-2");
    expect(meet({ ...FRESH, tale: 1, stage: 2 }, "gardener").line?.voice).toBe("fleurs-0-2");
    expect(meet(work, "lady").line?.voice).toBe("lady-hello");
  });
  it("en mode livraison, l'histoire attend, sauf si l'habitant n'a rien d'autre à dire", () => {
    const save: Save = { ...FRESH, stage: 1, track: "mission" };
    expect(meet(save, "baker").line?.voice).toBe("m1-ask");
    expect(meet({ ...save, mission: 1 }, "baker").line?.voice).toBe("pain-1-1");
    expect(act(save, { do: "shop" }).event).toBe("shop");
  });
  it("ce qui est déjà dans le sac compte : l'étape se passe toute seule", () => {
    expect(advance({ ...FRESH, stage: 1, bag: { ble: 9 } }).stage).toBe(3);
    expect(achieve({ ...FRESH, stage: 2 }, { do: "beat", id: "slime", count: 1 })).toMatchObject({ stage: 2, tally: 0 });
    expect(isChore({ do: "go", place: "flamme" })).toBe(false);
  });
  it("le bouton de suivi fait le tour, et l'histoire disparaît une fois finie", () => {
    expect((["tale", "mission", "hunt"] as const).map((track) => nextTrack({ ...FRESH, track }))).toEqual(["mission", "hunt", "tale"]);
    expect((["hunt", "tower"] as const).map((track) => nextTrack({ ...FRESH, tale: QUESTS.length, giant: 99_999, track }))).toEqual(["tower", "mission"]);
  });
});

describe("niveaux, gains et lieux", () => {
  it("dix niveaux, de plus en plus longs, qui rendent plus fort", () => {
    expect([levelOf(0), levelOf(59), levelOf(60), levelOf(99999)]).toEqual([1, 1, 2, TOP]);
    expect([shareOf(0), shareOf(110), shareOf(99999)]).toEqual([0, 0.5, 1]);
    const gaps = STEPS.slice(1).map((v, i) => v - (STEPS[i] ?? 0));
    expect([...gaps].sort((a, b) => a - b)).toEqual(gaps);
    expect([extraHearts(1), extraHearts(TOP), extraPower(1), extraPower(TOP)]).toEqual([0, 4, 0, 3]);
  });
  it("une bête donne des écus, du butin et de l'expérience ; un chef bien plus", () => {
    const boar = spawnHerd(den, "boar", 1)[0] as ReturnType<typeof spawnHerd>[number], boss = bossOf("grand-sanglier");
    if (!boss) throw new Error("chef inconnu");
    const one = defeat({ ...FRESH, tale: 99 }, boar, 1), chief = defeat({ ...FRESH, tale: 5, stage: 3 }, spawnBoss(den, boss), 1);
    expect(one).toMatchObject({ coins: speciesOf("boar").coins, xp: XP.beast * speciesOf("boar").level });
    expect(chief.coins).toBeGreaterThan(one.coins);
    expect(chief.stage).toBe(3);
    expect(Object.values(chief.loots).every((n) => n > 0)).toBe(true);
  });
  it("sac plein : la quête avance quand même", () => {
    const full: Save = { ...FRESH, stage: 2, bag: addTo({}, "bois", ROOM) };
    expect(isFull(full)).toBe(true);
    expect(reap(full, "ble", 1)).toMatchObject({ tally: 1, album: { ble: 1 } });
    expect(land(FRESH, { fish: "gardon", cm: 14 })).toMatchObject({ bag: { gardon: 1 }, album: { gardon: 14 } });
  });
  it("on arrive quand on est assez près", () => {
    expect([reached("flamme", { x: -9, z: 40 }), reached("flamme", { x: 9, z: 40 }), reached("taniere", { x: 104, z: 80 })]).toEqual([true, false, true]);
    expect([inClearing({ x: 104, z: 70 }), inClearing({ x: 0, z: 0 })]).toEqual([true, false]);
  });
});
