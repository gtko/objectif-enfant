import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Layout } from "../src/ui/street/assets";
import { folkOf } from "../src/ui/street/crowd";
import { boxOf, type Spot, type Town, walkable } from "../src/ui/street/ground";
import { type Beast, spawnBoss, spawnHerd } from "../src/ui/street/bestiaire/rules";
import { bossOf, speciesOf } from "../src/ui/street/bestiaire/species";
import { ARCH, bearing, dropSpot, goalText, onRadar, type Place, PORCH, targetOf, wayTo, type World } from "../src/ui/street/guide";
import { HUNTS, LEVELS, MISSIONS, type Npc, PROPS } from "../src/ui/street/missions";
import mouths from "../src/ui/street/mouths.json";
import { type Act, choose, deedDone, errandOf, FRESH, huntOf, missionOf, PAY, pickUp, propOf, readyParcel, type Save, takeFrom, talk } from "../src/ui/street/quest";
import { resourceOf } from "../src/ui/street/recolte/catalogue";
import { GOODS, goodOf, heartsOf, LOOT_PRICE, POTIONS_MAX, powerOf, sellAll, trade, worthOf } from "../src/ui/street/shop";
import { ERRANDS } from "../src/ui/street/tale/chapters";
import { PLACES } from "../src/ui/street/tale/places";
import { script } from "../src/ui/street/tale/script";

const layout = JSON.parse(readFileSync(new URL("../public/rue/layout.json", import.meta.url), "utf8")) as Layout;
const [bx, bz, deg] = layout.bakery;
const town: Town = { boxes: layout.solids.map(boxOf), bakery: { x: bx, z: bz, turn: (deg * Math.PI) / 180 } };
const folks = folkOf(town).filter((f) => Math.abs(f.at.x) < 50 && Math.abs(f.at.z) < 100), here = { x: 0, z: 10 };
const world = (more: Partial<World> = {}): World => ({ place: "town", folks, beasts: [], item: null, plant: () => ({ x: 40, z: 60 }), herd: () => ({ x: -30, z: 90 }), shore: () => ({ x: 80, z: 80 }), ...more });
const den = { x: 300, z: 0, r: 16, boxes: [], floor: () => 0 };
const going: Save = { ...FRESH, track: "mission" };
/** Fait le petit travail demandé avant la livraison. */
const work = (save: Save): Save => { const { chore } = errandOf(save); return chore.do === "gather" ? readyParcel({ ...save, bag: { [chore.id]: chore.count } }) : deedDone(save, chore); };
const answerTo = (save: Save): Act => ({ do: "answer", rank: missionOf(save).riddles[save.level][2] });

describe("textes et voix", () => {
  it("chaque phrase a son enregistrement et le mouvement de ses lèvres", () => {
    const lines = script(), files = lines.map((l) => l.file);
    expect(new Set(files).size).toBe(files.length);
    for (const file of files) {
      expect(existsSync(new URL(`../public/rue/voix/${file}.mp3`, import.meta.url)), file).toBe(true);
      expect((mouths as Record<string, string>)[file], file).toMatch(/^[a-x]{10,}$/);
    }
  });
  it("vingt missions, un colis pour chacune, trois réponses différentes", () => {
    expect(MISSIONS).toHaveLength(20);
    expect(PROPS).toHaveLength(20);
    for (const { from, to, riddles } of MISSIONS) {
      expect(from).not.toBe(to);
      for (const level of LEVELS) expect(new Set(riddles[level][1]).size).toBe(3);
    }
  });
});

describe("livraisons", () => {
  it("les vingt missions se jouent à la suite, dans les trois classes", () => {
    for (const level of LEVELS) {
      let save: Save = { ...going, level };
      for (let i = 0; i < 20; i++) {
        const { from, to } = missionOf(save);
        const asked0 = talk(save, from);
        expect(asked0.line?.choices[0]?.act).toEqual({ do: "need" });
        expect(choose(asked0.save, { do: "need" }).line?.text).toBe(errandOf(save).ask);
        expect(talk(asked0.save, from).line?.voice).toBe(`m${i + 1}-need`);
        save = pickUp(work(asked0.save));
        expect(save).toMatchObject({ step: "carry", bag: {} });
        const asked = talk(save, to);
        expect(asked.line?.choices).toHaveLength(3);
        const end = choose(asked.save, answerTo(save));
        expect(end.event).toBe("right");
        expect(end.line?.voice).toBe(`m${i + 1}-thanks`);
        save = end.save;
      }
      expect(save).toMatchObject({ coins: 20 * PAY.first, mission: 20, xp: 500 });
      expect(missionOf(save)).toBe(MISSIONS[0]);
    }
  });
  it("une erreur : on encourage, on rappelle la question, et la suite rapporte moins", () => {
    const carry: Save = { ...going, step: "carry" }, wrong = choose(carry, { do: "answer", rank: 0 });
    expect(wrong).toMatchObject({ event: "wrong", save: { missed: true, coins: 0 }, line: { voice: "seller-again", recall: missionOf(carry).riddles.cp[0] } });
    expect(choose(wrong.save, answerTo(carry)).save).toMatchObject({ coins: PAY.later, missed: false });
  });
  it("les réponses tournent, et chacun a son mot à dire", () => {
    const firsts = [0, 1, 2].map((mission) => talk({ ...FRESH, mission, step: "carry" }, missionOf({ ...FRESH, mission }).to).line?.choices.map((c) => c.act));
    expect(new Set(firsts.map((acts) => JSON.stringify(acts?.[0]))).size).toBeGreaterThan(1);
    expect(talk(FRESH, "colin").line?.voice).toBe("colin-hello");
    expect(talk(FRESH, "mage").line?.choices.map((c) => c.act.do)).toEqual(["shop", "close"]);
    expect(choose(FRESH, { do: "shop" })).toMatchObject({ event: "shop", line: null });
    expect(choose(FRESH, { do: "close" })).toEqual({ save: FRESH, line: null });
    expect(pickUp(FRESH)).toBe(FRESH);
    expect(propOf(FRESH)).toBe("it-loaf");
  });
});

describe("petits travaux avant une livraison", () => {
  it("un par mission, faisable, et raconté avec le bon nombre", () => {
    expect(ERRANDS).toHaveLength(20);
    for (const { chore, ask } of ERRANDS) {
      if (chore.count > 1) expect(ask).toContain(String(chore.count));
      if (chore.do === "gather") expect(resourceOf(chore.id), chore.id).toBeDefined();
      if (chore.do === "beat") expect(speciesOf(chore.id).level).toBeLessThanOrEqual(3);
    }
  });
  it("seul le bon travail compte, et la récolte est donnée en échange du colis", () => {
    const need: Save = { ...going, step: "need" }, wheat = { ble: 5, bois: 1 };
    expect(deedDone(need, { do: "fish", count: 1 })).toMatchObject({ step: "need", chore: 0 });
    expect(deedDone(need, { do: "gather", id: "bois", count: 9 }).step).toBe("need");
    const ready = readyParcel({ ...need, bag: wheat });
    expect(ready.step).toBe("fetch");
    expect(pickUp(ready).bag).toEqual({ ble: 2, bois: 1 });
    expect(talk(ready, "baker").line?.voice).toBe("m1-ask");
    expect(takeFrom({ ble: 1 }, "ble", 4)).toEqual({});
  });
});

describe("chasses", () => {
  it("accepter, vaincre trois gelées, être payé, puis le sanglier", () => {
    const track: Save = { ...FRESH, track: "hunt" };
    expect(talk(track, "hunter").line?.voice).toBe("h1-ask");
    let save = choose(track, { do: "hunt" }).save;
    expect(talk(save, "hunter").line?.voice).toBe("hunter-hello");
    save = deedDone(save, { do: "beat", id: "taupe", count: 1 });
    expect(save.kills).toBe(0);
    for (let i = 0; i < 3; i++) save = deedDone(save, { do: "beat", id: "slime", count: 1 });
    expect(save.prey).toBe("back");
    expect(deedDone(save, { do: "beat", id: "slime", count: 1 }).kills).toBe(3);
    const paid = talk(save, "hunter");
    expect(paid).toMatchObject({ event: "paid", save: { coins: HUNTS[0].reward, hunt: 1, prey: "ask", kills: 0 } });
    expect(huntOf(paid.save).beast).toBe("boar");
  });
  it("ensuite Gontran trouve toujours une chasse à la force du héros", () => {
    for (const [xp, most] of [[0, 2], [900, 7], [3600, 11]] as const) for (let hunt = 2; hunt < 40; hunt++) {
      const next = huntOf({ ...FRESH, xp, hunt }), prey = speciesOf(next.beast);
      expect(prey.animal ?? false).toBe(false);
      expect(prey.level).toBeLessThanOrEqual(most);
      expect(next.reward).toBeGreaterThan(15);
      expect(next.voice).toBe("hunt-new");
    }
  });
});

describe("boutique", () => {
  const rich: Save = { ...FRESH, coins: 200 };
  it("acheter met l'objet, le reprendre l'enlève, sans repayer", () => {
    const axe = trade(rich, "axe");
    expect(axe).toMatchObject({ coins: 140, owned: ["axe"], worn: { weapon: "axe" } });
    expect(powerOf(axe)).toBe(2);
    const off = trade(axe, "axe");
    expect([off.coins, off.worn.weapon, powerOf(off)]).toEqual([140, undefined, 1]);
    expect(trade(off, "axe").worn.weapon).toBe("axe");
    expect([heartsOf(rich), heartsOf(trade(rich, "shield"))]).toEqual([4, 6]);
  });
  it("jamais de dette, et cinq potions au plus", () => {
    expect(trade(FRESH, "axe")).toBe(FRESH);
    expect(trade(rich, "inconnu")).toBe(rich);
    let save = rich;
    for (let i = 0; i < 9; i++) save = trade(save, "potion");
    expect(save).toMatchObject({ potions: POTIONS_MAX, coins: 175 });
  });
  it("Brillelame est offerte, jamais vendue, et le niveau rend plus fort", () => {
    expect(trade(rich, "brillelame")).toBe(rich);
    expect(powerOf({ ...FRESH, worn: { weapon: "brillelame" } })).toBe(2);
    expect([powerOf({ ...FRESH, xp: 3600 }), heartsOf({ ...FRESH, xp: 3600 })]).toEqual([4, 8]);
  });
  it("Mélusine rachète le butin et les poissons, pas les récoltes", () => {
    const full: Save = { ...FRESH, loots: { gel: 3 }, bag: { ble: 4, gardon: 2 } }, worth = worthOf(full);
    expect(worth).toBeGreaterThan(3 * LOOT_PRICE);
    expect(sellAll(full)).toMatchObject({ coins: worth, loots: {}, bag: { ble: 4 } });
    expect(worthOf(sellAll(full))).toBe(0);
  });
  it("chaque article a sa vignette", () => {
    for (const { id } of GOODS) expect(existsSync(new URL(`../public/rue/objets/${id}.webp`, import.meta.url)), id).toBe(true);
    expect(goodOf(undefined)).toBeUndefined();
  });
});

describe("guidage", () => {
  const whoAt = (id: Npc): Spot | undefined => folks.find((f) => f.id === id)?.at;
  it("la flèche montre l'habitant, le travail, le colis, puis le destinataire", () => {
    expect(targetOf(going, world(), here)).toMatchObject({ kind: "npc", at: whoAt("baker") });
    expect(targetOf({ ...going, step: "need" }, world(), here)).toMatchObject({ kind: "npc", at: whoAt("smith") });
    expect(targetOf({ ...going, step: "need", tools: ["serpe"] }, world(), here)).toMatchObject({ kind: "item", at: { x: 40, z: 60 } });
    expect(targetOf({ ...going, step: "need", mission: 9 }, world(), here)).toMatchObject({ kind: "place", at: { x: 80, z: 80 } });
    expect(targetOf({ ...going, step: "need", tools: ["serpe"] }, world({ plant: () => null }), here)).toBeNull();
    expect(targetOf({ ...going, step: "fetch" }, world({ item: here }), here)).toMatchObject({ kind: "item", at: here });
    expect(targetOf({ ...going, step: "carry" }, world(), here)).toMatchObject({ kind: "npc", at: whoAt("seller") });
    expect(targetOf(going, world({ folks: [] }), here)).toBeNull();
  });
  it("pendant la chasse : Gontran, le troupeau, la bête la plus proche, le retour", () => {
    const hunt: Save = { ...FRESH, track: "hunt" }, fight: Save = { ...hunt, prey: "fight" }, beasts = spawnHerd(den, "slime", 3, 4), last = beasts[2] as Beast;
    expect(targetOf(hunt, world(), here)?.at).toEqual(whoAt("hunter"));
    expect(targetOf(fight, world(), here)).toMatchObject({ kind: "place", at: { x: -30, z: 90 } });
    expect(targetOf(fight, world({ place: "wild", beasts }), last.at)).toMatchObject({ kind: "beast", at: last.at });
    expect(targetOf({ ...fight, prey: "back" }, world({ place: "wild" }), here)?.at).toEqual(whoAt("hunter"));
  });
  it("pendant l'histoire : habitant, lieu, chef, et rien pendant une cinématique", () => {
    const boss = bossOf("grand-sanglier"), tale = (n: number, stage: number): Save => ({ ...FRESH, tools: ["serpe"], tale: n, stage });
    if (!boss) throw new Error("chef inconnu");
    expect(targetOf(FRESH, world(), here)).toBeNull();
    expect(goalText(FRESH, "town")).toBe("");
    expect(targetOf(tale(0, 1), world(), here)?.at).toEqual(whoAt("baker"));
    expect(targetOf(tale(0, 2), world(), here)).toMatchObject({ kind: "item" });
    expect(targetOf(tale(3, 0), world(), here)?.at).toBe(PLACES.flamme);
    expect(targetOf(tale(5, 3), world(), here)?.at).toBe(PLACES.taniere);
    const chief = spawnBoss({ ...den, ...PLACES.taniere }, boss);
    expect(targetOf(tale(5, 3), world({ beasts: [chief] }), here)).toMatchObject({ kind: "beast", at: chief.at });
    expect([tale(0, 1), tale(0, 2), tale(1, 2), tale(2, 1), tale(3, 0), tale(5, 3)].map((s) => goalText(s, "wild"))).toEqual(["Va parler à Maître Froment", "Récolte des épis de blé : 0 sur 6", "Chasse, Taupe casquée : 0 sur 3", "Pêche au bord de l'eau : 0 sur 2", "Va jusqu'à la Flamme de Valdoré", "Bats le grand sanglier de mousse"]);
    expect(targetOf(tale(10, 3), world(), here)?.at).toBe(PLACES.pre);
    expect([goalText(tale(10, 3), "wild"), goalText(tale(6, 2), "wild")]).toEqual(["Bats le roi des gelées", "Va jusqu'à la place de Port-Mouette"]);
    expect(targetOf(tale(99, 0), world(), here)?.at).toEqual(whoAt("baker"));
  });
  it("le but est dit en clair à chaque étape", () => {
    const said = (more: Partial<Save>, place: Place = "town"): string => goalText({ ...going, ...more }, place);
    expect([said({}), said({ step: "need" }), said({ step: "need", bag: { ble: 2 }, tools: ["serpe"] }), said({ step: "fetch" }), said({ step: "carry" })]).toEqual(["Va parler à Maître Froment", "Va chercher une serpe à la forge", "Récolte des épis de blé : 2 sur 3", "Va chercher un pain chaud chez Maître Froment", "Apporte un pain chaud à Capucine"]);
    const hunt = { track: "hunt" } as const;
    expect(said(hunt)).toContain("Gontran");
    expect(said({ ...hunt, prey: "back" })).toContain("Retourne voir");
    expect(said({ ...hunt, prey: "back" }, "wild")).toContain("Rentre à Valdoré");
    expect(said({ ...hunt, prey: "fight", kills: 1 }, "wild")).toContain("1 sur 3");
    expect(said({ ...hunt, prey: "fight", hunt: 1 }, "wild")).toContain("anglier");
  });
  it("on passe par la porte de la boulangerie, jamais par le mur", () => {
    const inside = whoAt("baker") as Spot;
    expect(wayTo(town, here, inside)).not.toEqual(inside);
    expect(wayTo(town, inside, here)).not.toEqual(here);
    expect(wayTo(town, here, { x: 0, z: 0 })).toEqual({ x: 0, z: 0 });
    const walled: Town = { ...town, wide: { inside: (p) => p.z < 26, height: () => 0, open: () => true, near: () => [] } }, out = { x: 40, z: 80 };
    expect(wayTo(walled, here, out)).toEqual(ARCH);
    expect(wayTo(walled, out, here)).toEqual(ARCH);
    expect(wayTo(walled, ARCH, here)).toEqual(PORCH);
    expect(wayTo(walled, out, { x: 0, z: 90 })).toEqual({ x: 0, z: 90 });
  });
  it("l'aiguille va à droite quand le but est à droite", () => {
    expect(bearing({ x: 0, z: 0 }, 0, { x: 0, z: -5 })).toBeCloseTo(0);
    expect(bearing({ x: 0, z: 0 }, 0, { x: 5, z: 0 })).toBeCloseTo(Math.PI / 2);
    expect(onRadar({ x: 0, z: 0 }, 0, { x: 13, z: 0 }, 26)).toEqual({ x: 0.5, y: 0, edge: false });
    expect(onRadar({ x: 0, z: 0 }, 0, { x: 0, z: -90 }, 26)).toMatchObject({ edge: true });
  });
  it("le colis est toujours posé à un endroit où l'on peut marcher", () => {
    for (const { at, path } of folks) for (const p of [at, ...(path ?? [])]) expect(walkable(town, dropSpot(town, p))).toBe(true);
    expect(dropSpot({ ...town, boxes: [{ ...here, hw: 9, hd: 9, turn: 0 }] }, here)).toEqual(here);
  });
});
