import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Matrix4, Vector3 } from "three/webgpu";
import { existsSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { lifeOf, spawnHerd, strike } from "../src/ui/street/bestiaire/rules";
import { BIOMES, BOSSES, IDS, speciesOf } from "../src/ui/street/bestiaire/species";
import { goalText, targetOf } from "../src/ui/street/guide";
import { canMake, craft, needsOf, newlyReady } from "../src/ui/street/forge/forge";
import { ForgePanel } from "../src/ui/street/forge/ForgePanel";
import { RECIPES, reserved, toMake } from "../src/ui/street/forge/recipes";
import { beastsOf, beatenIn, noteBeast, storyOf } from "../src/ui/street/late/book";
import { BookPanel } from "../src/ui/street/late/BookPanel";
import { ChestPanel } from "../src/ui/street/late/ChestPanel";
import { canOpen, CHEST_PRICE, missing, openStarChest, RARE, SURE, SURPRISES, WISH, wish } from "../src/ui/street/late/chest";
import { giantOf, slain, stalks, weekOf } from "../src/ui/street/late/giant";
import { gild, ODDS, TREASURE } from "../src/ui/street/late/golden";
import { castClouds, PUFFS } from "../src/ui/street/late/clouds";
import { StarPanel } from "../src/ui/street/late/StarPanel";
import { canPick, freeStars, HEARTS_MAX, NO_PICKS, picksIn, pickStar, STAR, starShare, starsOf } from "../src/ui/street/late/stars";
import { climbed, climbs, floorNow, floorOf, GRAND, guardsOf, PRIZE, prizeOf, towerOpen } from "../src/ui/street/late/tower";
import { chooseStar, make, openSurprise, orders, resetStreet, store, streetNow, tell, wishFor } from "../src/ui/street/link";
import { resourceOf } from "../src/ui/street/recolte/catalogue";
import { FRESH, type Save } from "../src/ui/street/quest";
import { Rank } from "../src/ui/street/Rank";
import { readSave } from "../src/ui/street/save";
import { Shop } from "../src/ui/street/ShopPanel";
import { goodOf, heartsOf, LOOT_PRICE, powerOf, sellAll, worthOf } from "../src/ui/street/shop";
import { CHAPTERS, QUESTS } from "../src/ui/street/tale/chapters";
import { defeat } from "../src/ui/street/tale/gains";
import { nextTrack } from "../src/ui/street/tale/story";
import { PLACES } from "../src/ui/street/tale/places";
import { castBurst, SPARKS } from "../src/ui/street/skills/burst";
import { chapterName, isLearnt, learnt, SKILL_IDS, SKILLS, skillIn, skillOf } from "../src/ui/street/skills/skills";
import { SkillList } from "../src/ui/street/skills/SkillList";
import { STEPS } from "../src/ui/street/tale/ranks";

vi.mock("../src/ui/street/voice", () => ({ say: vi.fn(), hush: vi.fn(), speaking: () => false, sfx: vi.fn() }));
const LAST = STEPS.at(-1) ?? 0, DONE: Save = { ...FRESH, tale: QUESTS.length, xp: LAST };
const den = { x: 0, z: 0, r: 16, boxes: [], floor: () => 0 };
beforeEach(() => { localStorage.clear(); resetStreet(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("les étoiles du héros", () => {
  it("viennent après le dernier niveau, une par palier", () => {
    expect([0, LAST, LAST + STAR - 1, LAST + STAR, LAST + STAR * 3.5].map(starsOf)).toEqual([0, 0, 0, 1, 3]);
    expect([starShare(LAST), starShare(LAST + STAR * 1.5)]).toEqual([0, 0.5]);
  });
  it("se changent en bonus, sans jamais en dépenser plus qu'on n'en a", () => {
    const rich = { ...DONE, xp: LAST + STAR * 2 }, strong = pickStar(rich, "power"), both = pickStar(strong, "heart");
    expect([freeStars(rich), freeStars(strong), freeStars(both)]).toEqual([2, 1, 0]);
    expect(pickStar(both, "purse")).toBe(both);
    expect([powerOf(both) - powerOf(rich), heartsOf(both) - heartsOf(rich)]).toEqual([1, 1]);
    expect(canPick({ xp: LAST + STAR * 99, picks: { ...NO_PICKS, heart: HEARTS_MAX } }, "heart")).toBe(false);
    const [slime] = spawnHerd(den, "slime", 1);
    if (!slime) throw new Error("pas de gelée");
    expect(defeat({ ...DONE, picks: { ...NO_PICKS, purse: 2 } }, slime, 1).coins - defeat(DONE, slime, 1).coins).toBe(2);
  });
  it("se relisent depuis l'appareil, même abîmées", () => {
    expect([picksIn({ heart: 99, power: 2 }), picksIn({ heart: -1 }), picksIn("rien"), picksIn(undefined)]).toEqual([{ heart: HEARTS_MAX, power: 2, purse: 0 }, NO_PICKS, NO_PICKS, NO_PICKS]);
    localStorage.setItem("oe.rue.save", JSON.stringify({ coins: 12, mission: 3 }));
    expect(readSave()).toMatchObject({ coins: 12, tower: 0, picks: NO_PICKS, dust: 0, dry: 0 });
  });
  it("l'écran les fait choisir et mène à la tour", () => {
    store({ ...DONE, xp: LAST + STAR });
    const { rerender } = render(<StarPanel save={streetNow().save} />);
    fireEvent.click(screen.getByRole("button", { name: "Choisir : Plus de force" }));
    expect(streetNow().save.picks.power).toBe(1);
    rerender(<StarPanel save={streetNow().save} />);
    expect(screen.getByText("Joue encore pour gagner la prochaine étoile.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Monter à la tour" }));
    expect(streetNow().save.track).toBe("tower");
    rerender(<StarPanel save={FRESH} />);
    expect(screen.queryByRole("button", { name: "Monter à la tour" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Fermer" }));
    expect(streetNow().panel).toBeNull();
  });
  it("le niveau prévient quand une étoile attend, et s'ouvre au toucher", () => {
    tell({ playing: true, save: DONE });
    store({ ...DONE, xp: LAST + STAR });
    expect(streetNow().shout).toContain("étoile");
    render(<Rank save={streetNow().save} />);
    fireEvent.click(screen.getByRole("button", { name: "Niveau 10, 1 étoile à choisir" }));
    expect(streetNow().panel).toBe("stars");
    chooseStar(null);
    expect(streetNow().panel).toBeNull();
  });
});

describe("la tour des nuages", () => {
  it("s'ouvre à la fin de l'histoire", () => {
    expect([towerOpen(FRESH), towerOpen(DONE), climbs(DONE), climbs({ ...DONE, track: "tower" }), climbs({ ...FRESH, track: "tower" })]).toEqual([false, true, false, true, false]);
  });
  it("un même étage est toujours le même ; plus haut, plus de gardiens et plus de vie", () => {
    expect(floorOf(7)).toEqual(floorOf(7));
    expect([1, 8, 16, 99].map((n) => floorOf(n).herd.length)).toEqual([3, 4, 5, 6]);
    expect(floorOf(41).hp).toBeGreaterThan(floorOf(1).hp);
    for (let n = 1; n < 60; n++) for (const id of floorOf(n).herd) expect(speciesOf(id).animal, `étage ${n}`).toBe(false);
  });
  it("tous les cinq étages, un grand monstre, et les dix y passent", () => {
    expect(Array.from({ length: 10 }, (_, i) => floorOf((i + 1) * GRAND).boss?.id)).toEqual(BOSSES.map((b) => b.id));
    const [chief] = guardsOf(GRAND * 11, den);
    expect(chief && [chief.boss, chief.hp === chief.most, lifeOf(chief)]).toEqual([BOSSES[0]?.id, true, 1]);
    expect(guardsOf(3, den).map((b) => b.id)).toEqual(floorOf(3).herd);
    expect(guardsOf(3, den).every((b) => lifeOf(b) === 1 && b.hp > speciesOf(b.id).hp)).toBe(true);
  });
  it("chaque victoire monte d'un étage et rapporte, sans s'emballer", () => {
    expect([prizeOf(1), prizeOf(5), prizeOf(49), prizeOf(500)]).toEqual([12, 40, PRIZE.top, PRIZE.top * 2]);
    expect(climbed(DONE)).toMatchObject({ tower: 1, coins: 12, xp: LAST + PRIZE.xp });
    expect(climbed({ ...DONE, tower: 4 }).xp).toBe(LAST + PRIZE.xp * 3);
    expect(floorNow({ ...DONE, tower: 4 })).toBe(5);
  });
  it("la boussole mène à la terrasse, puis au gardien le plus proche", () => {
    const save: Save = { ...DONE, track: "tower" }, world = { place: "wild" as const, folks: [], item: null, plant: () => null, herd: () => null, shore: () => ({ x: 0, z: 0 }) }, guards = guardsOf(1, den);
    expect(targetOf(save, { ...world, beasts: [] }, { x: 0, z: 0 })?.at).toBe(PLACES.trone);
    expect(targetOf(save, { ...world, beasts: guards }, { x: 0, z: 0 })?.kind).toBe("beast");
    expect([goalText(save, "wild"), goalText({ ...save, tower: 4 }, "wild")]).toEqual(["Tour des nuages, étage 1 : bats tous les gardiens", "Tour des nuages, étage 5 : bats le grand monstre"]);
  });
  it("les nuages entourent la terrasse sans gêner le combat, et montent haut dans le ciel", () => {
    const { root, show } = castClouds(42), at = new Vector3(), m = new Matrix4();
    expect(root.visible).toBe(false);
    show(true, 1);
    expect([root.visible, root.rotation.y > 0, root.position.y]).toEqual([true, true, 42]);
    let top = 0;
    for (let i = 0; i < PUFFS; i++) { root.getMatrixAt(i, m); at.setFromMatrixPosition(m); top = Math.max(top, at.y); if (at.y < 5) expect(Math.hypot(at.x, at.z)).toBeGreaterThan(PLACES.trone.r + 4); }
    expect(top).toBeGreaterThan(50);
  });
});

describe("les coffres étoilés", () => {
  const rich: Save = { ...FRESH, coins: 1000 }, commons = SURPRISES.filter((g) => g.chest === "common");
  it("se paient en écus, et donnent un objet que l'on porte aussitôt", () => {
    const { save, find } = openStarChest(rich, 0.9, 0);
    expect([save.coins, find?.dust, save.dry]).toEqual([1000 - CHEST_PRICE, 0, 1]);
    expect(find && [save.owned, save.worn[find.good.slot]]).toEqual([[find?.good.id], find?.good.id]);
    expect(openStarChest({ ...rich, coins: CHEST_PRICE - 1 }, 0, 0)).toMatchObject({ find: null, save: { coins: CHEST_PRICE - 1 } });
  });
  it("donnent un objet rare selon la chance affichée, et à coup sûr au dixième", () => {
    expect(openStarChest(rich, RARE - 0.01, 0.99).find?.good.chest).toBe("rare");
    let save = rich;
    const found = Array.from({ length: SURE }, () => { const next = openStarChest(save, 0.99, 0); save = next.save; return next.find?.good.chest; });
    expect(found).toEqual([...Array<string>(SURE - 1).fill("common"), "rare"]);
    expect(save.dry).toBe(0);
  });
  it("changent un doublon en poussière, et dix poussières en l'objet de son choix", () => {
    const again = openStarChest({ ...rich, owned: [commons[0]?.id ?? ""] }, 0.9, 0);
    expect([again.find?.dust, again.save.dust, again.save.owned.length]).toEqual([1, 1, 1]);
    const picked = wish({ ...rich, dust: WISH }, "aurore");
    expect(picked).toMatchObject({ dust: 0, owned: ["aurore"], worn: { mount: "aurore" } });
    expect([wish(rich, "aurore"), wish({ ...rich, dust: WISH }, "inconnu").dust]).toEqual([rich, WISH]);
  });
  it("ne prennent plus d'écus quand tout est trouvé", () => {
    const full = { ...rich, owned: SURPRISES.map((g) => g.id) };
    expect([missing(full).length, canOpen(full), openStarChest(full, 0, 0).find]).toEqual([0, false, null]);
    render(<ChestPanel save={full} />);
    expect(screen.getByRole("button", { name: "Tu as tout trouvé !" }).hasAttribute("disabled")).toBe(true);
  });
  it("l'écran affiche les chances, ouvre, et laisse choisir", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    store({ ...rich, coins: CHEST_PRICE });
    tell({ shop: true });
    const shop = render(<Shop save={streetNow().save} />);
    fireEvent.click(screen.getByRole("button", { name: "Coffres étoilés" }));
    expect([streetNow().shop, streetNow().panel]).toEqual([false, "chest"]);
    shop.unmount();
    const { rerender } = render(<ChestPanel save={streetNow().save} />);
    expect(screen.getByText(/Objet simple : 85 %. Objet rare : 15 %, et certain au plus tard dans 10 coffres/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: `Ouvrir un coffre : ${CHEST_PRICE} écus` }));
    expect(screen.getByRole("status").textContent).toContain("Tenue d'or");
    fireEvent.click(screen.getByRole("button", { name: "Super !" }));
    store({ ...streetNow().save, dust: WISH, dry: 9 });
    rerender(<ChestPanel save={streetNow().save} />);
    fireEvent.click(screen.getByRole("button", { name: "Choisir : Minuit" }));
    expect(streetNow().save.owned).toEqual(["or", "minuit"]);
    expect(openSurprise()).toBeNull();
    wishFor("caramel");
    expect(streetNow().save.owned).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Fermer" }));
    expect(streetNow().panel).toBeNull();
  });
});

describe("le livre du héros", () => {
  it("garde les scènes passées, chapitre par chapitre", () => {
    expect(storyOf(FRESH)).toEqual([]);
    expect(storyOf({ tale: 0, stage: 1 })).toEqual([{ name: CHAPTERS[0], pages: [{ id: "ouverture", title: "La fête du pain" }] }]);
    const all = storyOf(DONE), scenes = QUESTS.flatMap((q) => q.steps).filter((s) => s.do === "scene");
    expect([all.length, all.flatMap((c) => c.pages).length]).toEqual([CHAPTERS.length, scenes.length]);
    expect(all[0]?.pages.map((p) => p.title)).toContain("Le grand sanglier de mousse (3)");
  });
  it("compte les bêtes battues, et chacune a son image", () => {
    const [slime] = spawnHerd(den, "slime", 1);
    if (!slime) throw new Error("pas de gelée");
    expect(defeat(FRESH, slime, 1).beaten).toEqual({ slime: 1 });
    expect(noteBeast({ slime: 1 }, "slime")).toEqual({ slime: 2 });
    expect([beatenIn({ slime: 2, licorne: 4, boar: -1 }), beatenIn(null)]).toEqual([{ slime: 2 }, {}]);
    expect([beastsOf(false).length, beastsOf(true).length]).toEqual([20, 10]);
    for (const id of [...beastsOf(false), ...beastsOf(true)]) expect(existsSync(`public/rue/betes/${id}.webp`), id).toBe(true);
  });
  it("l'écran relance une scène et montre la collection", () => {
    tell({ panel: "book" });
    const { rerender } = render(<BookPanel save={{ ...DONE, beaten: { slime: 2, lapin: 1 } }} />);
    fireEvent.click(screen.getByRole("button", { name: "Revoir : La fête du pain" }));
    expect([orders.replay, streetNow().panel]).toEqual(["ouverture", null]);
    fireEvent.click(screen.getByRole("tab", { name: "Monstres" }));
    expect(screen.getByText(/^1 sur 20\. Touche une image\./)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Gelée" }));
    expect(screen.getByText(/Gelée : 2 victoires. Où : .*Niveau 1/)).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Animaux" }));
    fireEvent.click(screen.getByRole("button", { name: "Lapin" }));
    expect(screen.getByText(/Lapin : 1 prise. Où/)).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Pas encore rencontré" })[0] as HTMLElement);
    expect(screen.getByText(/^Pas encore rencontré/)).toBeTruthy();
    rerender(<BookPanel save={FRESH} />);
    fireEvent.click(screen.getByRole("tab", { name: "Histoire" }));
    expect(screen.getByText("Ton histoire va bientôt commencer.")).toBeTruthy();
    tell({ panel: "book" });
    fireEvent.click(screen.getByRole("button", { name: "Fermer" }));
    expect(streetNow().panel).toBeNull();
  });
});

describe("la forge d'Aldric", () => {
  /** Tout ce que demande un plan, et pas plus. */
  const readyFor = (id: string): Save => {
    const plan = RECIPES.find((one) => one.id === id);
    if (!plan) throw new Error(id);
    return { ...FRESH, coins: plan.coins, loots: { ...plan.loots }, bag: { ...plan.things } };
  };
  it("deux plans par région, avec des matériaux qui se trouvent dans la région", () => {
    for (const biome of BIOMES) expect(RECIPES.filter((plan) => plan.biome === biome)).toHaveLength(2);
    for (const { id, biome, loots, things } of RECIPES) {
      const drops = IDS.map(speciesOf).filter((one) => one.biomes.includes(biome)).flatMap((one) => one.drops.map(([loot]) => loot as string));
      for (const loot of Object.keys(loots)) expect(drops, `${id} : ${loot}`).toContain(loot);
      for (const thing of Object.keys(things)) expect(resourceOf(thing)?.biomes, `${id} : ${thing}`).toContain(biome);
    }
  });
  it("échange les matériaux contre l'objet, aussitôt porté et plus fort", () => {
    for (const { id } of RECIPES) {
      const save = readyFor(id), made = craft(save, id), good = goodOf(id);
      expect(made, id).toMatchObject({ coins: 0, loots: {}, bag: {}, owned: [id] });
      expect(powerOf(made) - powerOf(FRESH)).toBe((good?.power ?? 1) - 1);
      expect(heartsOf(made) - heartsOf(FRESH)).toBe(good?.hearts ?? 0);
      expect(craft(made, id)).toBe(made);
    }
    const poor = { ...readyFor("epee-pres"), coins: 0 };
    expect([craft(poor, "epee-pres"), craft(FRESH, "epee-pres"), craft(FRESH, "axe")]).toEqual([poor, FRESH, FRESH]);
    expect(needsOf(FRESH, RECIPES[0] as (typeof RECIPES)[number])[0]).toMatchObject({ name: "Goutte de gelée", have: 0, want: 3 });
    expect(craft({ ...readyFor("epee-pres"), loots: { gelee: 5, aile: 2, os: 1 } }, "epee-pres").loots).toEqual({ gelee: 2, os: 1 });
  });
  it("Mélusine n'achète pas ce qui sert encore à la forge", () => {
    const save: Save = { ...FRESH, loots: { gelee: 5, plume: 2 } };
    expect([reserved(save, "gelee"), reserved(save, "plume"), worthOf(save)]).toEqual([3, 0, 4 * LOOT_PRICE]);
    expect(sellAll(save)).toMatchObject({ coins: 4 * LOOT_PRICE, loots: { gelee: 3 } });
    const all: Save = { ...save, owned: RECIPES.map(({ id }) => id) };
    expect([toMake(all).length, sellAll(all).loots]).toEqual([0, {}]);
  });
  it("prévient quand un objet devient possible, et l'écran le fabrique", () => {
    const save = readyFor("epee-pres"), plan = RECIPES[0] as (typeof RECIPES)[number];
    expect([canMake(save, plan), newlyReady(FRESH, save)?.id, newlyReady(save, save)]).toEqual([true, "epee-pres", undefined]);
    tell({ playing: true, save: { ...FRESH }, panel: "forge" });
    store(save);
    expect(streetNow().shout).toBe("La forge peut fabriquer : Épée des prés !");
    const { rerender } = render(<ForgePanel save={save} />);
    expect(screen.getAllByRole("button", { name: /^Il manque des choses/ })).toHaveLength(RECIPES.length - 1);
    fireEvent.click(screen.getByRole("button", { name: "Fabriquer : Épée des prés" }));
    expect(streetNow().save.worn.weapon).toBe("epee-pres");
    rerender(<ForgePanel save={streetNow().save} />);
    fireEvent.click(screen.getByRole("button", { name: "Enlever : Épée des prés" }));
    expect(streetNow().save.worn.weapon).toBeUndefined();
    rerender(<ForgePanel save={{ ...save, coins: 4 }} />);
    expect((screen.getByRole("button", { name: "Encore 6 écus : Épée des prés" }) as HTMLButtonElement).disabled).toBe(true);
    make("epee-pres");
    fireEvent.click(screen.getByRole("button", { name: "Fermer" }));
    expect(streetNow().panel).toBeNull();
  });
});

describe("les techniques du héros", () => {
  /** Histoire arrêtée juste après ce chapitre. */
  const after = (chapter: number): number => QUESTS.filter((q) => q.chapter <= chapter).length;
  it("une nouvelle toutes les deux villes, et l'on garde celle que l'on préfère", () => {
    expect([1, 2, 4, 6, 8, 10].map((n) => learnt({ tale: after(n) }).length)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(isLearnt({ tale: after(2) - 1 }, "tourbillon")).toBe(false);
    expect([skillOf(FRESH), skillOf(DONE), skillOf({ ...DONE, skill: "soin" }), skillOf({ tale: after(2), skill: "soin" })]).toEqual([null, "souffle", "soin", "tourbillon"]);
    expect([skillIn("elan"), skillIn("vol"), chapterName("tourbillon")]).toEqual(["elan", null, CHAPTERS[1]]);
  });
  it("un coup large touche derrière, un souffle porte loin devant", () => {
    const [near] = spawnHerd(den, "slime", 1);
    if (!near) throw new Error("pas de gelée");
    const behind = { at: { x: near.at.x, z: near.at.z + 2.5 }, heading: 0 }, front = { at: { x: near.at.x, z: near.at.z - 6 }, heading: 0 };
    expect([strike(near, den, behind, 1), strike(near, den, front, 1)]).toEqual([near, near]);
    expect(strike(near, den, { ...behind, reach: SKILLS.tourbillon.blow?.reach ?? { far: 0, arc: 0 } }, 1).hp).toBe(near.hp - 1);
    expect(strike(near, den, { ...front, reach: SKILLS.souffle.blow?.reach ?? { far: 0, arc: 0 } }, 1).hp).toBe(near.hp - 1);
  });
  it("les étincelles se rangent autour du héros puis s'éteignent", () => {
    const burst = castBurst(), at = { x: 5, y: 1, z: 7 };
    burst.follow(at, 0, 0.1);
    expect([burst.root.visible, burst.root.count]).toEqual([false, SPARKS]);
    for (const id of SKILL_IDS) {
      burst.start(id);
      burst.follow(at, 1, 0.2);
      expect([burst.root.visible, burst.root.position.x, burst.root.rotation.y], id).toEqual([true, 5, 1]);
      burst.follow(at, 1, 5);
      expect(burst.root.visible).toBe(false);
    }
  });
  it("se choisissent dans le livre, et la nouvelle est annoncée", () => {
    tell({ playing: true, save: { ...DONE, tale: after(2) - 1 } });
    store({ ...DONE, tale: after(2) });
    expect(streetNow().shout).toBe("Nouvelle technique : Tourbillon !");
    const { rerender } = render(<BookPanel save={{ ...DONE, tale: after(4) }} />);
    fireEvent.click(screen.getByRole("tab", { name: "Techniques" }));
    expect(screen.getAllByText("???")).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "Choisir : Tourbillon" }));
    expect(streetNow().save.skill).toBe("tourbillon");
    rerender(<SkillList save={{ ...DONE, skill: "elan" }} />);
    expect((screen.getByRole("button", { name: "Choisir : Élan" }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("bêtes dorées et géant de la semaine", () => {
  it("une bête dorée par troupeau, rarement, avec un petit trésor", () => {
    const herd = spawnHerd(den, "slime", 3);
    expect(gild(herd, 1, 0).some((b) => b.gold)).toBe(false);
    expect(gild(herd, ODDS * 3 - 0.001, 0.5).map((b) => b.gold ?? false)).toEqual([false, true, false]);
    const [plain] = herd;
    if (!plain) throw new Error("pas de gelée");
    const usual = defeat(FRESH, plain, 1), rich = defeat(FRESH, { ...plain, gold: true }, 1);
    expect([rich.coins - usual.coins, usual.golds, rich.golds]).toEqual([TREASURE, {}, { slime: 1 }]);
    render(<BookPanel save={{ ...rich }} />);
    fireEvent.click(screen.getByRole("tab", { name: "Monstres" }));
    expect(screen.getByText("★")).toBeTruthy();
  });
  it("un nouveau géant chaque lundi, parmi les chefs déjà battus", () => {
    const sunday = Date.UTC(2026, 11, 27, 23), monday = Date.UTC(2026, 11, 28, 1), week = weekOf(monday);
    expect(week - weekOf(sunday)).toBe(1);
    expect(giantOf(FRESH, week)).toBeNull();
    expect(new Set(Array.from({ length: BOSSES.length }, (_, i) => giantOf(DONE, week + i)?.boss.id)).size).toBe(BOSSES.length);
    const done = slain(DONE, week);
    expect([giantOf(done, week), giantOf(done, week + 1) !== null]).toEqual([null, true]);
  });
  it("la boussole le propose tant qu'il attend", () => {
    expect([nextTrack({ ...DONE, track: "hunt" }), nextTrack({ ...DONE, track: "giant" }), nextTrack({ ...slain(DONE), track: "hunt" })]).toEqual(["giant", "tower", "tower"]);
    expect([stalks(DONE), stalks({ ...DONE, track: "giant" })?.place]).toEqual([null, giantOf(DONE)?.place]);
  });
});
