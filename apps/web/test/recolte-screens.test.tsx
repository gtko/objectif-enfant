import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Group, Mesh, MeshBasicMaterial } from "three/webgpu";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { slotOf } from "../src/ui/street/recolte/AbacusBoard";
import { BagPanel } from "../src/ui/street/recolte/BagPanel";
import { AFAR, bobOf, castAngler, castFish, castResource, farOf, lengthOf, loadHarvest } from "../src/ui/street/recolte/cast";
import type { Catch } from "../src/ui/street/recolte/fishing";
import { Fishing } from "../src/ui/street/recolte/FishingPanel";
import { RIPE } from "../src/ui/street/recolte/gather";
import { GatherRing } from "../src/ui/street/recolte/GatherRing";
import { tick } from "../src/ui/street/recolte/noise";
import { useCatch } from "../src/ui/street/recolte/useCatch";
import { setMuted } from "../src/ui/scene/sound";

vi.mock("three/addons/loaders/GLTFLoader.js", () => ({ GLTFLoader: class { setMeshoptDecoder() { return this; } async loadAsync(url: string) { const scene = new Group(); scene.name = url; return { scene }; } } }));

let frames: FrameRequestCallback[] = [], time = 0;
const played: string[] = [];
beforeEach(() => {
  frames = []; time = 1000; played.length = 0;
  vi.stubGlobal("requestAnimationFrame", (run: FrameRequestCallback) => frames.push(run));
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  vi.stubGlobal("Audio", class { volume = 1; constructor(url: string) { played.push(url); } play() { return Promise.resolve(); } });
  setMuted(false);
  localStorage.setItem("oe.rue.cours", "boulier");
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
/** Fait passer du temps, image par image. */
const pass = (seconds: number): void => act(() => { for (let i = 0; i < seconds * 20; i++) { time += 50; frames.splice(0).forEach((run) => run(time)); } });
const button = (name: string | RegExp): HTMLElement => screen.getByRole("button", { name });

describe("écran de pêche", () => {
  const open = (props: Partial<Parameters<typeof Fishing>[0]> = {}) => { const onEnd = vi.fn(), onChange = vi.fn(), view = render(<Fishing grade="cp" biome="prairie" level={1} roll={() => 0.1} onEnd={onEnd} onChange={onChange} {...props} />); return { onEnd, onChange, view }; };

  it("patience, touche, calculs sur le boulier, puis le poisson dans le sac", () => {
    const { onEnd, onChange, view } = open();
    fireEvent.pointerDown(button("Tirer !"));
    expect(screen.getByRole("status").textContent).toContain("Trop tôt");
    pass(2.3);
    expect(screen.getByRole("status").textContent).toBe("Ça mord ! Tire !");
    fireEvent.click(button("Tirer !"), { detail: 0 });
    // Hasard fixé à 0,1 : le calcul est toujours 1 + 1, avec 1 déjà posé.
    for (let round = 0; round < 2; round++) {
      expect(screen.getByTestId("sum").textContent).toBe("1 + 1 = ?");
      expect(screen.getByTestId("digit-0").textContent).toBe("1");
      if (round === 0) { fireEvent.click(button("C'est 1 !")); expect(screen.getByRole("status").textContent).toContain("plus grand"); fireEvent.click(button("C'est 1 !")); }
      expect(view.container.querySelectorAll(".glow")).toHaveLength(round === 0 ? 1 : 0);
      fireEvent.click(button("unités, boule du bas 5"));
      fireEvent.click(button("Recommencer"));
      fireEvent.click(button("unités, boule du bas 2"));
      fireEvent.click(button("C'est 2 !"));
    }
    expect(screen.getByRole("heading").textContent).toMatch(/^Gardon de \d+ cm$/);
    expect(screen.getByRole("img", { name: "1 étoile sur 3" })).toBeTruthy();
    fireEvent.click(button("Dans le sac !"));
    expect(onEnd).toHaveBeenCalledWith({ fish: "gardon", cm: expect.any(Number), stars: 1 });
    expect(played).toEqual(expect.arrayContaining(["/rue/son/plouf.mp3", "/rue/son/boule.mp3", "/rue/son/prise.mp3"]));
    view.unmount();
    expect(onChange).toHaveBeenLastCalledWith(null);
  });
  it("s'arrête quand on veut, et prévient si les poissons sont trop forts", () => {
    const { onEnd } = open({ biome: "desert" });
    expect(screen.getByText(/Reviens au niveau 4/)).toBeTruthy();
    pass(0.2);
    fireEvent.click(button("Arrêter"));
    expect(onEnd).toHaveBeenCalledWith(null);
  });
  it("les fausses touches font un petit bruit", () => {
    open({ roll: () => 0.5 });
    pass(3.4);
    expect(screen.getByRole("status").textContent).toContain("petite touche");
    expect(played).toContain("/rue/son/touche.mp3");
    expect(useCatch).toBeTypeOf("function");
  });
  it("les boules s'écartent d'un cran quand elles ne comptent pas", () => {
    expect([slotOf("fives", 0, true), slotOf("fives", 0, false), slotOf("fives", 1, false)]).toEqual([2, 1, 0]);
    expect([slotOf("ones", 0, true), slotOf("ones", 0, false), slotOf("ones", 4, false)]).toEqual([0, 1, 5]);
  });
});

describe("récolte et sac", () => {
  it("frapper dans la zone dorée compte double", () => {
    const onStrike = vi.fn(), view = render(<GatherRing resource="pierre" level={2} growth={{ ...RIPE, hits: 1 }} onStrike={onStrike} />);
    fireEvent.pointerDown(button("Creuser : Pierre"));
    pass(0.8);
    fireEvent.click(button("Creuser : Pierre"), { detail: 0 });
    expect(onStrike.mock.calls).toEqual([[false], [true]]);
    view.rerender(<GatherRing resource="or" level={2} growth={RIPE} onStrike={onStrike} />);
    expect(screen.getByText("Pépite d'or : reviens au niveau 9")).toBeTruthy();
    view.rerender(<GatherRing resource="pierre" level={2} growth={{ ...RIPE, rest: 5 }} onStrike={onStrike} />);
    expect(view.container.innerHTML).toBe("");
  });
  it("le sac montre les quantités, les records et où chercher le reste", () => {
    const onClose = vi.fn();
    render(<BagPanel bag={{ ble: 12, truite: 1 }} album={{ truite: 48 }} onClose={onClose} />);
    expect(screen.getByText("13 sur 60")).toBeTruthy();
    expect(button("Épi de blé : 12")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Pas encore trouvé" })[0] as HTMLElement);
    expect(screen.getByText(/Pars l'explorer/).textContent).toContain("Prairie, Montagne");
    fireEvent.click(screen.getByRole("tab", { name: /Poissons/ }));
    fireEvent.click(button("Truite : 1"));
    expect(screen.getByText(/Ton record : 48 cm/)).toBeTruthy();
    fireEvent.click(button("Fermer"));
    expect(onClose).toHaveBeenCalled();
  });
  it("son coupé : aucun bruit", () => { setMuted(true); tick("boule"); expect(played).toEqual([]); });
});

describe("objets en 3D", () => {
  const models = new Group().add(...["ble", "gardon", "canne", "flotteur"].map((name) => { const m = new Mesh(undefined, new MeshBasicMaterial({ name: "MI_Beast" })); m.name = name; return m; }));
  const matter = () => new MeshBasicMaterial();
  const line = (over: Partial<Catch>): Catch => ({ fish: "gardon", stage: "wait", t: 0.5, until: 9, teases: 0, note: null, sum: null, done: 0, total: 2, tries: 0, errors: 0, quick: 0, cm: 25, stars: 0, ...over });

  it("la plante tremble, disparaît, puis repousse", () => {
    const { root, show } = castResource("ble", models, matter), body = root.children[0], run = (growth: typeof RIPE, n = 40): void => { for (let i = 0; i < n; i++) show(growth, 0.05); };
    show({ ...RIPE, hits: 1 }, 0.05);
    expect(body?.rotation.z).not.toBe(0);
    run({ ...RIPE, rest: 30 });
    expect(body?.visible).toBe(false);
    run(RIPE);
    expect([body?.visible, body?.scale.x]).toEqual([true, expect.closeTo(1, 3)]);
  });
  it("la ligne suit la partie, et le poisson pris pend au fil", async () => {
    const { root, show } = castAngler(models, matter, 0.2), still = root.children.length, float = root.children[1];
    show(null, 0.05);
    expect(root.visible).toBe(false);
    for (let i = 0; i < 80; i++) show(line({}), 0.05);
    expect(float?.position.z).toBeCloseTo(AFAR, 1);
    for (let i = 0; i < 80; i++) show(line({ stage: "pull", done: 1 }), 0.05);
    expect(float?.position.z).toBeLessThan(AFAR - 0.5);
    show(line({ stage: "won", t: 2 }), 0.05);
    expect([root.children.length, float?.visible]).toEqual([still + 1, false]);
    expect(root.children.at(-1)?.position.y).toBeGreaterThan(0.2);
    show(null, 0.05);
    expect(root.children).toHaveLength(still);
    expect(bobOf(line({ stage: "bite" }))).toBeLessThan(bobOf(line({})));
    expect(bobOf(line({ stage: "nibble" }))).toBeLessThan(0);
    expect([farOf(line({})), farOf(line({ stage: "won" }))]).toEqual([1, 0]);
    expect(lengthOf(250)).toBeLessThan(2);
    const fish = castFish("gardon", models, matter);
    fish.show(1, 0.1);
    expect(fish.root.children[0]?.rotation.y).toBeGreaterThan(0);
    expect((await loadHarvest()).name).toBe("/rue/recolte.glb");
  });
});
