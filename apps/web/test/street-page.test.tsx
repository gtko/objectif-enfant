import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Street } from "../src/pages/Street";
import { pad } from "../src/ui/scene/game";
import { resetStreet, tell, wish } from "../src/ui/street/link";
import { FRESH } from "../src/ui/street/quest";

const stage = vi.hoisted(() => ({ start: vi.fn(), stop: vi.fn() }));
const voice = vi.hoisted(() => ({ say: vi.fn(), hush: vi.fn(), sfx: vi.fn(), music: vi.fn(), lipsOf: () => null }));
vi.mock("../src/ui/street/voice", () => voice);
vi.mock("../src/ui/street/stage", () => ({ startStreet: stage.start }));

describe("<Street>", () => {
  beforeEach(() => { localStorage.clear(); wish.travel = false; stage.stop.mockClear(); stage.start.mockReset().mockResolvedValue({ stop: stage.stop }); resetStreet(); });
  afterEach(() => { cleanup(); window.history.replaceState(null, "", "/"); });
  it("montre le chargement, puis la mission jusqu'au bout", async () => {
    window.history.replaceState(null, "", "/rue?qualite=low&webgpu");
    const { unmount } = render(<Street />);
    act(() => tell({ part: 0.5 }));
    expect(screen.getByRole("progressbar").getAttribute("value")).toBe("50");
    await vi.waitFor(() => expect(stage.start).toHaveBeenCalledWith(expect.anything(), { tier: "low", webgl: false }));
    act(() => tell({ status: "ready", api: "WebGL 2", fps: 41.6, worst: 30, near: "baker" }));
    fireEvent.click(screen.getByRole("button", { name: "Jouer" }));
    expect(screen.getByText(/42 images\/s · au pire 30 · WebGL 2/)).toBeTruthy();
    expect(screen.getByText("Va parler à Maître Froment")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Maître Froment" }));
    expect(screen.getByText(/Porte ce pain/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Continuer" }));
    expect(screen.getByText("Ramasse : un pain chaud")).toBeTruthy();
    unmount();
    await vi.waitFor(() => expect(stage.stop).toHaveBeenCalled());
  });
  it("la chasse : passage, cœurs, vie du sanglier, potion, épée", () => {
    render(<Street />);
    act(() => tell({ status: "ready", playing: true, near: "gate" }));
    fireEvent.click(screen.getByRole("button", { name: "Vers la clairière" }));
    expect(wish.travel).toBe(true);
    act(() => tell({ place: "glade", foe: 0.4, hearts: 1, shout: "Bien joué !", save: { ...FRESH, potions: 1 } }));
    expect(screen.getByRole("button", { name: "Rentrer en ville" })).toBeTruthy();
    expect(screen.getByRole("progressbar", { name: "Vie du sanglier" }).getAttribute("value")).toBe("0.4");
    expect(screen.getByText("Bien joué !")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Boire une potion/ }));
    expect(screen.getByRole("img", { name: "3 cœurs sur 4" })).toBeTruthy();
    fireEvent.pointerDown(screen.getByRole("button", { name: "Frapper" }));
    expect(pad.hit).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Chasse" }));
    expect(screen.getByRole("button", { name: "Livraisons" })).toBeTruthy();
    act(() => tell({ shop: true }));
    expect(screen.getByRole("dialog", { name: "La boutique de Mélusine" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Frapper" })).toBeNull();
  });
  it("le bouton du son et l'écran en veille coupent la musique", () => {
    render(<Street />);
    act(() => tell({ status: "ready", playing: true }));
    fireEvent.click(screen.getByRole("button", { name: "Son" }));
    expect(voice.music).toHaveBeenLastCalledWith(null);
    act(() => tell({ place: "glade" }));
    fireEvent.click(screen.getByRole("button", { name: "Son coupé" }));
    expect(voice.music).toHaveBeenLastCalledWith("chasse");
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    fireEvent(document, new Event("visibilitychange"));
    expect(voice.music).toHaveBeenLastCalledWith(null);
    hidden.mockReturnValue(false);
    fireEvent(document, new Event("visibilitychange"));
    expect(voice.music).toHaveBeenLastCalledWith("chasse");
    hidden.mockRestore();
  });
  it("explique quand la 3D ne démarre pas", async () => {
    stage.start.mockRejectedValue(new Error("pas de carte graphique"));
    render(<Street />);
    expect(await screen.findByText("La rue ne s'affiche pas")).toBeTruthy();
    expect(stage.start).toHaveBeenCalledWith(expect.anything(), { tier: undefined, webgl: true });
  });
});
