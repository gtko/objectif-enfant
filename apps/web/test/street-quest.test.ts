import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Layout } from "../src/ui/street/assets";
import { folkOf } from "../src/ui/street/crowd";
import { boxOf, type Spot, type Town, walkable } from "../src/ui/street/ground";
import { ARCH, bearing, DENS, dropSpot, goalText, onRadar, type Place, PORCH, targetOf, wayTo, type World } from "../src/ui/street/guide";
import { type Arena, type Beast, bites, bump, HP, spawn, stepBeast, strike } from "../src/ui/street/hunt";
import { HUNTS, LEVELS, MISSIONS, type Npc, PROPS, voiceLines } from "../src/ui/street/missions";
import mouths from "../src/ui/street/mouths.json";
import { type Act, beaten, choose, FRESH, huntOf, missionOf, PAY, pickUp, propOf, type Save, talk } from "../src/ui/street/quest";
import { GOODS, goodOf, heartsOf, POTIONS_MAX, powerOf, trade } from "../src/ui/street/shop";

const layout = JSON.parse(readFileSync(new URL("../public/rue/layout.json", import.meta.url), "utf8")) as Layout;
const [bx, bz, deg] = layout.bakery;
const town: Town = { boxes: layout.solids.map(boxOf), bakery: { x: bx, z: bz, turn: (deg * Math.PI) / 180 } };
const folks = folkOf(town), here = { x: 0, z: 10 };
const world = (more: Partial<World> = {}): World => ({ place: "town", folks, beasts: [], item: null, ...more });
const den: Arena = { x: 300, z: 0, r: 16, boxes: [{ x: 306, z: 5, hw: 1, hd: 1, turn: 0 }], floor: () => 0 };
const answerTo = (save: Save): Act => ({ do: "answer", rank: missionOf(save).riddles[save.level][2] });

describe("textes et voix", () => {
  it("chaque phrase a son enregistrement et le mouvement de ses lèvres", () => {
    const lines = voiceLines(), files = lines.map((l) => l.file);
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
      let save: Save = { ...FRESH, level };
      for (let i = 0; i < 20; i++) {
        const { from, to } = missionOf(save);
        save = pickUp(talk(save, from).save);
        expect(save.step).toBe("carry");
        const asked = talk(save, to);
        expect(asked.line?.choices).toHaveLength(3);
        const end = choose(asked.save, answerTo(save));
        expect(end.event).toBe("right");
        expect(end.line?.voice).toBe(`m${i + 1}-thanks`);
        save = end.save;
      }
      expect(save).toMatchObject({ coins: 20 * PAY.first, mission: 20 });
      expect(missionOf(save)).toBe(MISSIONS[0]);
    }
  });
  it("une erreur : on encourage, on rappelle la question, et la suite rapporte moins", () => {
    const carry: Save = { ...FRESH, step: "carry" }, wrong = choose(carry, { do: "answer", rank: 0 });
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

describe("chasses", () => {
  it("accepter, vaincre trois gelées, être payé, puis le sanglier", () => {
    const track: Save = { ...FRESH, track: "hunt" };
    expect(talk(track, "hunter").line?.voice).toBe("h1-ask");
    let save = choose(track, { do: "hunt" }).save;
    expect(talk(save, "hunter").line?.voice).toBe("hunter-hello");
    for (let i = 0; i < 3; i++) save = beaten(save);
    expect(save.prey).toBe("back");
    expect(beaten(save)).toBe(save);
    const paid = talk(save, "hunter");
    expect(paid).toMatchObject({ event: "paid", save: { coins: HUNTS[0].reward, hunt: 1, prey: "ask", kills: 0 } });
    expect(huntOf(paid.save).beast).toBe("boar");
  });
  it("la gelée bondit vers le héros et mord en l'air, sauf s'il saute", () => {
    let [slime] = spawn("slime", 1, den) as [Beast];
    const hero = { x: slime.at.x, z: slime.at.z + 4 }, seen = new Set<string>();
    let bitten = false;
    for (let i = 0; i < 400; i++) { slime = stepBeast(slime, hero, 0.02); seen.add(slime.mode); bitten ||= bites(slime, { at: hero, y: 0 }); }
    expect(seen).toEqual(new Set(["roam", "hop"]));
    expect(bitten).toBe(true);
    expect(bites({ ...slime, mode: "hop", at: hero, y: 0.1 }, { at: hero, y: 1.2 })).toBe(false);
  });
  it("le sanglier vise, charge, puis reste étourdi contre un obstacle", () => {
    let [boar] = spawn("boar", 1, den) as [Beast];
    const hero = { x: den.x, z: 6 }, seen: string[] = [];
    for (let i = 0; i < 900; i++) { boar = stepBeast(boar, hero, 0.02); if (seen.at(-1) !== boar.mode) seen.push(boar.mode); expect(Math.hypot(boar.at.x - den.x, boar.at.z)).toBeLessThan(den.r); }
    expect(seen.slice(0, 5)).toEqual(["roam", "aim", "rush", "daze", "roam"]);
    expect(bites({ ...boar, mode: "rush", at: hero }, { at: hero, y: 0 })).toBe(true);
  });
  it("l'épée touche devant seulement, et le sanglier étourdi prend double dégât", () => {
    const [slime] = spawn("slime", 1, den) as [Beast], [boar] = spawn("boar", 1, den) as [Beast];
    const from = (b: Beast, heading: number) => ({ at: { x: b.at.x, z: b.at.z - 1.5 }, heading });
    expect(strike(slime, from(slime, Math.PI), 1)).toBe(slime);
    const hurt = strike(slime, from(slime, 0), 1);
    expect(hurt.hp).toBe(HP.slime - 1);
    expect(hurt.at.z).toBeGreaterThan(slime.at.z);
    expect(strike({ ...boar, mode: "daze" }, from(boar, 0), 2).hp).toBe(HP.boar - 4);
    const gone = strike({ ...slime, hp: 1 }, from(slime, 0), 1);
    expect(gone).toMatchObject({ mode: "gone", hp: 0 });
    expect(strike(gone, from(slime, 0), 1)).toBe(gone);
    expect(stepBeast(gone, here, 0.1)).toMatchObject({ mode: "gone", t: 0.1 });
    expect(bump(gone, gone.at)).toBe(gone.at);
    const pushed = bump(boar, { x: boar.at.x + 0.2, z: boar.at.z });
    expect(pushed.x).toBeCloseTo(boar.at.x + 0.95);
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
  it("chaque article a sa vignette", () => {
    for (const { id } of GOODS) expect(existsSync(new URL(`../public/rue/objets/${id}.webp`, import.meta.url)), id).toBe(true);
    expect(goodOf(undefined)).toBeUndefined();
  });
});

describe("guidage", () => {
  const whoAt = (id: Npc): Spot | undefined => folks.find((f) => f.id === id)?.at;
  it("la flèche montre l'habitant, le colis, puis le destinataire", () => {
    expect(targetOf(FRESH, world(), here)).toMatchObject({ kind: "npc", at: whoAt("baker") });
    expect(targetOf({ ...FRESH, step: "fetch" }, world({ item: here }), here)).toMatchObject({ kind: "item", at: here });
    expect(targetOf({ ...FRESH, step: "carry" }, world(), here)).toMatchObject({ kind: "npc", at: whoAt("seller") });
    expect(targetOf(FRESH, world({ folks: [] }), here)).toBeNull();
  });
  it("pendant la chasse : Gontran, le repaire, la bête la plus proche, le retour", () => {
    const hunt: Save = { ...FRESH, track: "hunt" }, fight: Save = { ...hunt, prey: "fight" }, beasts = spawn("slime", 3, den), last = beasts[2] as Beast;
    expect(targetOf(hunt, world(), here)?.at).toEqual(whoAt("hunter"));
    expect(targetOf(fight, world(), here)).toMatchObject({ kind: "place", at: DENS.slime });
    expect(targetOf(fight, world({ place: "wild", beasts }), last.at)).toMatchObject({ kind: "beast", at: last.at });
    expect(targetOf({ ...fight, prey: "back" }, world({ place: "wild" }), here)?.at).toEqual(whoAt("hunter"));
  });
  it("le but est dit en clair à chaque étape", () => {
    const said = (more: Partial<Save>, place: Place = "town"): string => goalText({ ...FRESH, ...more }, place);
    expect([said({}), said({ step: "fetch" }), said({ step: "carry" })]).toEqual(["Va parler à Maître Froment", "Ramasse : un pain chaud", "Apporte un pain chaud à Capucine"]);
    const hunt = { track: "hunt" } as const;
    expect(said(hunt)).toContain("Gontran");
    expect(said({ ...hunt, prey: "back" })).toContain("Retourne voir");
    expect(said({ ...hunt, prey: "back" }, "wild")).toContain("Rentre à Valdoré");
    expect(said({ ...hunt, prey: "fight" })).toContain("grande porte");
    expect(said({ ...hunt, prey: "fight", kills: 1 }, "wild")).toContain("1 sur 3");
    expect(said({ ...hunt, prey: "fight", hunt: 1 }, "wild")).toContain("sanglier");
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
