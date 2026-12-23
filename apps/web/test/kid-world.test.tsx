import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { KidWorld } from "../src/pages/KidWorld";
import { avatarNow, cue, pad, resetPad, setHud } from "../src/ui/scene/game";
import { muted, playCue, setMuted, TUNES } from "../src/ui/scene/sound";
import { sceneState } from "../src/ui/scene/store";

vi.mock("canvas-confetti", () => ({ default: vi.fn() }));
const hero = { kind: "wizard", name: "Zed", victories: 0, fullness: 60, energy: 100, sleeping: false } as never;
const ready = { status: "ready", gems: 3, gemsMax: 30, chests: 1, chestsMax: 4, pops: 2, door: null } as const;
const mount = (over: { hero?: never | null } = {}) => {
  const onEnter = vi.fn();
  render(<KidWorld hero={hero} xp={0} onEnter={onEnter} {...over} />);
  return onEnter;
};
beforeEach(() => { localStorage.clear(); resetPad(); setHud(ready); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("<KidWorld>", () => {
  it("montre le score, le héros choisi, et propose d'entrer dans le lieu tout proche", () => {
    const onEnter = mount();
    expect(avatarNow()).toEqual({ kind: "wizard", stage: 1 });
    expect(screen.getByLabelText("Cristaux : 3 sur 30")).toBeTruthy();
    expect(screen.getByLabelText("Coffres : 1 sur 4")).toBeTruthy();
    expect(screen.getByLabelText("Monstres chassés : 2")).toBeTruthy();
    act(() => setHud({ door: "shop" }));
    fireEvent.click(screen.getByRole("button", { name: "Voir le marchand" }));
    expect(onEnter).toHaveBeenCalledWith("shop");
  });
  it("sans héros, on joue quand même et on peut aller en choisir un", () => {
    const onEnter = mount({ hero: null });
    fireEvent.click(screen.getByRole("button", { name: "Choisir mon héros" }));
    expect(onEnter).toHaveBeenCalledWith("hero");
  });
  it("sans 3D, renvoie vers les missions", () => {
    setHud({ status: "failed" });
    const onEnter = mount();
    fireEvent.click(screen.getByRole("button", { name: "Voir mes missions" }));
    expect(onEnter).toHaveBeenCalledWith("home");
  });
  it("annonce le chargement, le conseil de départ, puis la vallée vidée", () => {
    setHud({ status: "loading" });
    mount();
    expect(screen.getByText(/se réveille/)).toBeTruthy();
    act(() => setHud({ status: "ready" }));
    expect(screen.getByText(/trouve les 4 coffres/)).toBeTruthy();
    act(() => cue("gem"));
    expect(screen.queryByText(/trouve les 4 coffres/)).toBeNull();
    const before = sceneState().cheers;
    act(() => { setHud({ gems: 30, chests: 4 }); cue("all"); });
    expect(screen.getByText(/tu as tout trouvé/)).toBeTruthy();
    expect(sceneState().cheers).toBe(before + 1);
  });
  it("se joue au clavier, et relâche tout en partant", () => {
    mount();
    fireEvent.keyDown(window, { code: "ArrowUp" });
    fireEvent.keyDown(window, { code: "KeyD" });
    expect(pad.x).toBeCloseTo(Math.SQRT1_2);
    expect(pad.y).toBeCloseTo(Math.SQRT1_2);
    fireEvent.keyUp(window, { code: "KeyD" });
    expect([pad.x, pad.y]).toEqual([0, 1]);
    fireEvent.keyDown(window, { code: "Space" });
    fireEvent.keyDown(window, { code: "KeyE" });
    fireEvent.keyDown(window, { code: "KeyP" });
    expect(pad).toMatchObject({ jump: true, hit: true });
    pad.jump = false;
    fireEvent.keyDown(screen.getByRole("button", { name: "Frapper" }), { code: "Space" });
    expect(pad.jump).toBe(false);
    fireEvent(window, new Event("blur"));
    expect(pad.y).toBe(0);
    fireEvent.keyDown(window, { code: "ArrowLeft" });
    cleanup();
    expect(pad.x).toBe(0);
    expect(document.body.classList.contains("w-on")).toBe(false);
  });
  it("se joue au doigt : manette, saut, coup et caméra", () => {
    mount();
    const stick = screen.getByTestId("stick"), look = screen.getByTestId("look");
    fireEvent.pointerDown(stick, { pointerId: 1, clientX: 26, clientY: -500, buttons: 1 });
    expect(pad.y).toBeGreaterThan(0.9);
    fireEvent.pointerMove(stick, { pointerId: 1, clientX: 500, clientY: 0, buttons: 1 });
    expect(pad.x).toBeCloseTo(1);
    fireEvent.pointerUp(stick, { pointerId: 1 });
    expect([pad.x, pad.y]).toEqual([0, 0]);
    fireEvent.pointerDown(look, { pointerId: 2, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(look, { pointerId: 2, clientX: 100, clientY: 50 });
    fireEvent.pointerMove(look, { pointerId: 3, clientX: 900, clientY: 50 });
    fireEvent.pointerUp(look, { pointerId: 2 });
    expect(pad.turn).toBeCloseTo(0.6);
    expect(pad.tilt).toBeCloseTo(0.2);
    fireEvent.pointerDown(screen.getByRole("button", { name: "Sauter" }));
    fireEvent.click(screen.getByRole("button", { name: "Frapper" }), { detail: 0 });
    expect(pad).toMatchObject({ jump: true, hit: true });
  });
});

describe("bruitages", () => {
  const audio = () => {
    const osc = { type: "", frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, connect: vi.fn((to: unknown) => to), start: vi.fn(), stop: vi.fn() };
    const gain = { gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, connect: vi.fn() };
    const resume = vi.fn(() => Promise.resolve());
    vi.stubGlobal("AudioContext", vi.fn(function () { return { currentTime: 0, state: "suspended", resume, destination: {}, createOscillator: () => osc, createGain: () => gain }; }));
    return { osc, resume };
  };
  it("joue chaque note, et le bouton coupe le son sur cet appareil", () => {
    const { osc, resume } = audio();
    mount();
    act(() => cue("chest"));
    expect(osc.start).toHaveBeenCalledTimes(TUNES.chest.length);
    expect(resume).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Son" }));
    expect(muted()).toBe(true);
    act(() => cue("chest"));
    expect(osc.start).toHaveBeenCalledTimes(TUNES.chest.length);
    fireEvent.click(screen.getByRole("button", { name: "Son coupé" }));
    expect(muted()).toBe(false);
  });
  it("reste muet sans erreur quand le navigateur n'a pas de son", () => {
    vi.stubGlobal("AudioContext", undefined);
    setMuted(false);
    expect(() => playCue("jump")).not.toThrow();
  });
});
