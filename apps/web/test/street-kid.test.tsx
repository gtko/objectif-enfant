import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AnimationClip, Bone, BoxGeometry, Group, Mesh, MeshBasicMaterial, Texture } from "three/webgpu";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { castKid, isWorn } from "../src/ui/street/kid/body";
import { anyLook, BODIES, colorOf, FIRST_LOOK, HAIRS, type Look, lookIn, SKINS } from "../src/ui/street/kid/look";
import { Maker } from "../src/ui/street/kid/Maker";
import { openStand, type Stand } from "../src/ui/street/kid/stand";
import { useStand } from "../src/ui/street/kid/useStand";
import { FRESH } from "../src/ui/street/quest";
import { keepSave, readSave } from "../src/ui/street/save";

const read = vi.hoisted(() => vi.fn());
const store = vi.hoisted(() => ({ fail: false }));
vi.mock("../src/ui/street/reading/aloud", () => ({ readAloud: read }));
const piece = (name: string, kind: string): Mesh => { const made = new Mesh(new BoxGeometry(), new MeshBasicMaterial({ name: kind })); made.name = name; return made; };
const body = (): Group => {
  const root = new Group(), head = new Bone(), face = piece("face_visage", "MI_Superhero");
  head.name = "Head";
  face.geometry.morphAttributes.position = [0, 1, 2].map(() => face.geometry.getAttribute("position"));
  face.updateMorphTargets();
  return root.add(head, face, piece("face_yeux", "MI_Eyes"), piece("ranger_tenue", "MI_Ranger"), piece("peasant_tenue", "MI_Peasant"), piece("hood_tissu", "MI_Ranger"), piece("open_col", "MI_Ranger"), piece("hair-longue_1", "MI_Hair_1"), piece("socle", "MI_Wood")) as Group;
};
const moves = [new AnimationClip("Idle_Loop", 1, []), new AnimationClip("Interact", 1, [])], bodies = { people: { girl: body(), boy: body() }, moves: { girl: moves, boy: moves } };
vi.mock("../src/ui/street/assets", () => ({ loadBodies: async () => { if (store.fail) throw new Error("hors ligne"); return bodies; }, openPaint: () => ({ texture: () => new Texture(), settled: async () => [] }) }));
const drawn = vi.hoisted(() => ({ render: vi.fn(), dispose: vi.fn(), setSize: vi.fn() }));
vi.mock("three/webgpu", async (original) => ({
  ...(await original<typeof import("three/webgpu")>()),
  WebGPURenderer: class { shadowMap = {}; backend = {}; render = drawn.render; dispose = drawn.dispose; setSize = drawn.setSize; async init() {} setClearColor() {} setPixelRatio() {} },
}));

const frames: FrameRequestCallback[] = [];
beforeEach(() => {
  frames.length = 0;
  store.fail = false;
  localStorage.clear();
  vi.clearAllMocks();
  vi.stubGlobal("requestAnimationFrame", (run: FrameRequestCallback) => frames.push(run));
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  Object.defineProperties(HTMLCanvasElement.prototype, { clientWidth: { value: 400, configurable: true }, clientHeight: { value: 800, configurable: true } });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const roll = (n: number): void => { for (let i = 0; i < n; i++) frames.at(-1)?.(i * 50); };

describe("l'apparence", () => {
  it("une apparence gardée se relit ; abîmée, elle est à refaire", () => {
    expect(lookIn({ ...FIRST_LOOK, body: "girl" })).toEqual({ ...FIRST_LOOK, body: "girl" });
    for (const broken of [undefined, null, "fille", { body: "dragon" }, { hair: "crête" }, { skin: 40 }, { eyes: -1 }]) expect(lookIn(broken)).toBeNull();
    keepSave({ ...FRESH, look: FIRST_LOOK });
    expect(readSave().look).toEqual(FIRST_LOOK);
  });
  it("au hasard, toujours une apparence possible", () => {
    for (let i = 0; i < 60; i++) { const look = anyLook(); expect(lookIn(look)).toEqual(look); }
    expect(anyLook(() => 0)).toMatchObject({ body: BODIES[0], hair: HAIRS[0], skin: 0 });
    expect(colorOf({ ...FIRST_LOOK, skin: 99 }, "skin")).toBe(SKINS[0]?.color);
  });
});

describe("le corps", () => {
  const worn = (look: Partial<Look>): string[] => ["ranger_a", "peasant_a", "hood_a", "open_a", "hair-longue_1", "hair-boule_1", "face_a"].filter((n) => isWorn(n, { ...FIRST_LOOK, ...look }));
  it("une seule tenue, une seule coiffure, et la capuche cache les cheveux", () => {
    expect(worn({ hair: "capuche", outfit: "ranger" })).toEqual(["ranger_a", "hood_a", "face_a"]);
    expect(worn({ hair: "longue", outfit: "peasant" })).toEqual(["peasant_a", "open_a", "hair-longue_1", "face_a"]);
  });
  it("les couleurs choisies vont au bon endroit, une tenue gagnée remplace la sienne", () => {
    const matter = vi.fn((kind: string) => new MeshBasicMaterial({ name: kind })), kid = castKid({ ...bodies, matter }, FIRST_LOOK), shown = (): string[] => { const names: string[] = []; kid.root.traverse((o) => { if ("isMesh" in o && o.visible && o.name.includes("_")) names.push(o.name); }); return names; };
    expect(shown()).toEqual(["face_visage", "face_yeux", "ranger_tenue", "hood_tissu"]);
    matter.mockClear();
    const next: Look = { ...FIRST_LOOK, hair: "longue", outfit: "peasant", skin: 4, eyes: 3, tone: 5 };
    kid.wear(next, 0xff0000);
    expect(shown()).toEqual(["face_visage", "face_yeux", "peasant_tenue", "open_col", "hair-longue_1"]);
    expect(matter.mock.calls).toEqual([["MI_Superhero", { dye: colorOf(next, "skin") }], ["MI_Eyes", { dye: colorOf(next, "eyes") }], ["MI_Peasant", { dye: 0xff0000 }], ["MI_Ranger", { dye: 0xff0000 }], ["MI_Hair_1", { dye: colorOf(next, "tone") }]]);
  });
});

describe("le socle en 3D", () => {
  it("montre le héros, change de corps, se rapproche du visage, puis se ferme", async () => {
    const shown = vi.fn(), stand = await openStand(document.createElement("canvas"), FIRST_LOOK, { shown });
    roll(4);
    expect(shown).toHaveBeenCalledTimes(1);
    expect(drawn.setSize).toHaveBeenCalledExactlyOnceWith(400, 800, false);
    const first = stand.kid, eye = (): number => (drawn.render.mock.lastCall?.[1] as { position: { z: number } }).position.z, far = eye();
    stand.wear({ ...FIRST_LOOK, body: "girl" });
    expect([stand.kid === first, first.root.visible, stand.kid.root.visible]).toEqual([false, false, true]);
    stand.frame("face");
    stand.turn(1);
    stand.play("Interact");
    stand.once("Interact");
    roll(40);
    expect(eye()).toBeLessThan(far - 1.5);
    expect(stand.kid.root.rotation.y).toBeCloseTo(1.18);
    stand.stop();
    expect(drawn.dispose).toHaveBeenCalled();
  });
});

describe("« Crée ton héros »", () => {
  const settle = async (): Promise<void> => { for (let i = 0; i < 12; i++) { await act(async () => { await new Promise((go) => { setTimeout(go, 0); }); }); act(() => roll(1)); } };
  it("on choisit étape par étape, chaque choix est lu, et le héros est rendu à la fin", async () => {
    const onDone = vi.fn();
    render(<Maker start={null} part={0.4} onDone={onDone} />);
    expect(screen.getByRole("status").textContent).toBe("Ton héros arrive…");
    await settle();
    expect(screen.queryByRole("status")).toBeNull();
    const tap = (role: string, name: string): void => { fireEvent.click(screen.getByRole(role, { name })); };
    tap("radio", "Garçon");
    tap("radio", "Peau brune");
    tap("button", "Suivant");
    tap("radio", "Chignons");
    tap("radio", "Cheveux roux");
    tap("button", "Suivant");
    tap("radio", "Yeux verts");
    tap("tab", "Tenue");
    tap("radio", "Village");
    tap("radio", "Tenue lilas");
    expect(read.mock.calls.flat()).toEqual(["Garçon", "Peau brune", "Cheveux", "Chignons", "Cheveux roux", "Yeux", "Yeux verts", "Tenue", "Village", "Tenue lilas"]);
    tap("button", "C'est moi !");
    expect(onDone).toHaveBeenCalledWith({ body: "boy", hair: "chignons", outfit: "peasant", skin: 3, tone: 3, eyes: 2, cloth: 4 });
    tap("button", "Au hasard");
    tap("button", "C'est moi !");
    expect(lookIn(onDone.mock.lastCall?.[0])).not.toBeNull();
  });
  it("sans 3D, on peut quand même choisir", async () => {
    store.fail = true;
    render(<Maker start={FIRST_LOOK} part={1} onDone={vi.fn()} />);
    await settle();
    expect(screen.getByText("Ton héros t'attend dans la ville.")).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Garçon" }).getAttribute("aria-checked")).toBe("true");
  });
  it("glisser le doigt fait tourner le héros ; fermer l'écran arrête la 3D", async () => {
    let stand: Stand | null = null;
    const Probe = () => { const view = useStand(FIRST_LOOK); ({ stand } = view); return <div data-testid="vue" {...view.spin}><canvas ref={view.canvas} /></div>; };
    const { unmount } = render(<Probe />);
    await settle();
    const zone = screen.getByTestId("vue"), angle = (): number => { roll(1); return (stand as unknown as Stand).kid.root.rotation.y; }, start = angle();
    fireEvent.pointerMove(zone, { clientX: 500 });
    expect(angle()).toBe(start);
    fireEvent.pointerDown(zone, { clientX: 100 });
    fireEvent.pointerMove(zone, { clientX: 200 });
    fireEvent.pointerUp(zone);
    fireEvent.pointerMove(zone, { clientX: 900 });
    expect(angle()).toBeCloseTo(start + 1.2);
    unmount();
    expect(drawn.dispose).toHaveBeenCalled();
  });
});
