import { AnimationClip, Bone, BufferGeometry, Color, Float32BufferAttribute, Group, InstancedMesh, type MeshStandardNodeMaterial, Matrix4, Mesh, MeshBasicMaterial, NumberKeyframeTrack, Texture } from "three/webgpu";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pad, resetPad } from "../src/ui/scene/game";
import { loadAssets, PEOPLE } from "../src/ui/street/assets";
import { FIRST_LOOK } from "../src/ui/street/kid/look";
import { resetStreet, streetNow, tell } from "../src/ui/street/link";
import { FRESH } from "../src/ui/street/quest";
import { matterOf } from "../src/ui/street/matter";
import { startStreet } from "../src/ui/street/stage";
import { buildTown, roofShape, shadowBlocks } from "../src/ui/street/town";
import { daylight } from "../src/ui/street/sky";
import { Scene } from "three/webgpu";

const engine = vi.hoisted(() => ({ scene: null as { children: unknown[] } | null, api: "WebGL 2", pending: 0, resize: vi.fn(), setTier: vi.fn(), render: vi.fn(), dispose: vi.fn() }));
vi.mock("../src/ui/street/engine", () => ({ startEngine: async (_canvas: unknown, scene: { children: unknown[] }) => { engine.scene = scene; return engine; } }));

const mesh = (name: string, kind: string): Mesh => {
  const shape = new BufferGeometry().setAttribute("position", new Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3)), made = new Mesh(shape, new MeshBasicMaterial({ name: kind }));
  made.name = name;
  return made;
};
const group = (name: string, ...parts: Mesh[]): Group => { const g = new Group().add(...parts); g.name = name; return g; };
const person = (): Group => { const head = new Bone(); head.name = "Head"; return group("corps", mesh("tenue", "MI_Peasant"), mesh("cheveux", "MI_Hair_1"), mesh("yeux", "MI_Eyes")).add(head) as Group; };
const layout = { plants: [["Bush", new Matrix4().toArray()], ["Bush", new Matrix4().makeTranslation(2, 0, 0).toArray()], ["Prop_Vine1", new Matrix4().toArray()]] as [string, number[]][], solids: [[0, -24, 2, 2, 0]], bakery: [-9.6, 8.4, 88] as [number, number, number], houses: [[-9.6, 8.4, 88, 8, 8, 2, 0, 1], [9, 8, -92, 6, 8, 2, 1, 0]], towers: [[5, -32, 2, 4, 12]] };
const files: Record<string, () => Group> = {
  back: () => new Group().add(mesh("town-back", "MI_Plaster"), mesh("tower", "MI_UnevenBrick")),
  street: () => new Group().add(group("bakery", mesh("a", "MI_Plaster"), mesh("b", "MI_WindowGlass")), group("z1", mesh("c", "MI_MetalOrnaments")), mesh("Fire", "MI_Fire"), mesh("Water", "MI_Water"), mesh("Hills", "MI_Grass"), mesh("d", "inconnue")),
  props: () => new Group().add(mesh("g-Rock_Medium_1", "Rocks"), mesh("it-loaf", "MI_Wood")),
  beasts: () => new Group().add(mesh("slime", "MI_Jelly"), mesh("hat-mage", "MI_Beast")),
  plants: () => new Group().add(group("P_Bush", mesh("Bush", "Leaves"), mesh("Bush_1", "Bark_NormalTree")), mesh("P_Prop_Vine1", "MI_Vine")),
};
const network = vi.hoisted(() => ({ down: 0 }));
vi.mock("../src/data/pack", () => ({ readPack: async (url: string) => { if (network.down && url.includes("region")) { network.down--; throw new Error("hors ligne"); } return url.replace(/^\/rue\/|\.glb$/g, ""); } }));
vi.mock("three/addons/loaders/GLTFLoader.js", () => ({
  GLTFLoader: class {
    setMeshoptDecoder() { return this; }
    async parseAsync(file: string) { const name = file; return { scene: (files[name] ?? person)(), animations: [new AnimationClip("Idle_Loop", 1, [new NumberKeyframeTrack("Head.position[x]", [0, 1], [0, 1])]), new AnimationClip("Jog_Fwd_Loop", 1, [])] }; }
  },
}));
vi.mock("three/webgpu", async (original) => {
  const three = await original<typeof import("three/webgpu")>();
  return {
    ...three,
    TextureLoader: class { load(_url: string, done?: () => void) { queueMicrotask(() => done?.()); return new three.Texture(); } },
    FileLoader: class { setResponseType() { return this; } async loadAsync() { return layout; } },
  };
});

const frames: FrameRequestCallback[] = [];
const canvas = (): HTMLCanvasElement => Object.defineProperties(document.createElement("canvas"), { clientWidth: { value: 1200 }, clientHeight: { value: 800 } });
beforeEach(() => {
  frames.length = 0;
  resetPad();
  resetStreet();
  vi.clearAllMocks();
  vi.stubGlobal("requestAnimationFrame", (run: FrameRequestCallback) => frames.push(run));
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
});
afterEach(() => vi.unstubAllGlobals());
/** Démarre la rue en faisant défiler les images derrière l'écran d'attente. */
async function open(options?: Parameters<typeof startStreet>[1]): ReturnType<typeof startStreet> {
  const starting = startStreet(canvas(), options);
  let done = false;
  void starting.then(() => { done = true; });
  for (let i = 0; !done && i < 400; i++) { await new Promise((go) => { setTimeout(go, 0); }); frames.at(-1)?.(i); }
  return starting;
}
const play = (count: number, gap: number, from = 0): void => { for (let i = 1; i <= count; i++) frames.at(-1)?.(from + i * gap); };

// En premier : ensuite, les fichiers sont gardés et ne se redemandent plus.
describe("premier chargement", () => {
  it("on joue en ville tout de suite ; le reste du royaume arrive après, même si le réseau hésite", async () => {
    network.down = 1;
    vi.useFakeTimers({ toFake: ["Date"] });
    const stage = await open();
    for (let i = 0; i < 20 && !streetNow().shout; i++) await new Promise((go) => { setTimeout(go, 0); });
    expect(streetNow().shout).toBe("Le reste du royaume arrive bientôt");
    stage.stop();
    vi.useRealTimers();
  });
});

describe("décor de la rue", () => {
  it("chaque image n'est demandée qu'une fois, le relief reste en valeurs brutes", async () => {
    const assets = await loadAssets(() => undefined);
    expect(assets.texture("Plaster")).toBe(assets.texture("Plaster"));
    expect(assets.texture("Plaster").colorSpace).toBe("srgb");
    expect(assets.texture("Plaster-n").colorSpace).toBe("");
    await assets.settled();
    expect(Object.keys(assets.people)).toEqual([...PEOPLE]);
  });
  it("les plantes sont répétées, les toits gardent leur ombre", async () => {
    const assets = await loadAssets(() => undefined), town = buildTown(assets, matterOf(assets.texture), daylight(new Scene(), 512).sun), many: InstancedMesh[] = [];
    town.traverse((o) => { if (o instanceof InstancedMesh) many.push(o); });
    expect(many.map((m) => m.count).sort()).toEqual([1, 2, 2]);
    expect(shadowBlocks(layout).children).toHaveLength(5);
    expect(roofShape(6, 8, 4).getAttribute("position").count).toBe(24);
  });
  it("réutilise une matière, et en crée une autre pour une autre teinture", () => {
    const matter = matterOf(() => new Texture());
    expect(matter("MI_Peasant")).toBe(matter("MI_Peasant"));
    expect(matter("MI_Peasant", { dye: 0xff0000 })).not.toBe(matter("MI_Peasant"));
    expect(matter("MI_Plaster", { light: "near" })).toMatchObject({ vertexColors: true });
    expect((matter("MI_Vine") as unknown as { color: Color }).color.getHex()).toBe(0xb9f060);
  });
  it("la peau garde un peu de lumière à l'ombre, avec ou sans teint choisi ; pas le tissu", () => {
    const matter = matterOf(() => new Texture()), lit = (name: string, dye?: number): boolean => Boolean((matter(name, dye === undefined ? {} : { dye }) as MeshStandardNodeMaterial).emissiveNode);
    expect([lit("MI_Superhero_Male"), lit("MI_Superhero_Female", 0xc58a5e), lit("MI_Peasant")]).toEqual([true, true, false]);
  });
});

describe("vie de la rue", () => {
  it("l'enfant change de héros en route : le corps change sans recharger", async () => {
    const stage = await open(), before = [...(engine.scene?.children ?? [])], put = (body: "girl" | "boy"): void => { tell({ save: { ...FRESH, look: { ...FIRST_LOOK, body } } }); play(2, 50); };
    put("boy");
    expect(engine.scene?.children).toEqual(before);
    put("girl");
    // Le héros et son compagnon laissent la place à deux autres.
    expect(engine.scene?.children).toHaveLength(before.length);
    expect(before.filter((o) => !engine.scene?.children.includes(o))).toHaveLength(2);
    stage.stop();
  });
  it("avance avec la manette, mesure la fluidité et baisse la qualité si besoin", async () => {
    const stage = await open();
    expect(streetNow()).toMatchObject({ status: "ready", api: "WebGL 2", tier: "high" });
    Object.assign(pad, { y: 1, jump: true, turn: 0.1 });
    play(110, 50);
    expect(engine.resize).toHaveBeenCalledWith(1200, 800);
    expect(pad).toMatchObject({ turn: 0, jump: false });
    expect(streetNow().fps).toBeCloseTo(20);
    expect(engine.setTier).toHaveBeenCalledWith("medium");
    const measured = streetNow().fps, drawn = engine.render.mock.calls.length;
    play(1, 5000, 50_000);
    // Au retour d'une pause, l'image est redessinée mais la longue attente ne compte pas dans la fluidité.
    expect([engine.render.mock.calls.length, streetNow().fps]).toEqual([drawn + 1, measured]);
    stage.stop();
    expect(engine.dispose).toHaveBeenCalled();
  });
  it("garde la qualité demandée, et propose de parler au boulanger dans la boutique", async () => {
    const stage = await open({ tier: "low" });
    play(110, 50);
    expect(engine.setTier).not.toHaveBeenCalled();
    stage.put({ at: { x: -8.2, z: 8.8 } }, { yaw: 1 });
    stage.step(0.05);
    expect(streetNow().near).toBe("baker");
  });
});
