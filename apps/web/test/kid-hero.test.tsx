import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { api, ApiError } from "../src/data/api";
import type { Hero } from "../src/data/types";
import HeroCamp from "../src/pages/HeroCamp";
import { HeroChoice } from "../src/pages/HeroChoice";
import { HeroFight } from "../src/pages/HeroFight";
import { HeroScene } from "../src/pages/HeroScene";
import { KidHero } from "../src/pages/KidHero";
import * as loader from "../src/ui/hero3d/load";
import { resetStreet, streetNow } from "../src/ui/street/link";
import { FRESH } from "../src/ui/street/quest";
import { keepSave } from "../src/ui/street/save";
import { FIND_MS } from "../src/ui/street/tale/camp";
import type { HeroStage } from "../src/ui/hero3d/stage";

vi.mock("canvas-confetti", () => ({ default: vi.fn() }));
vi.mock("../src/ui/hero3d/load", () => ({ loadStage: vi.fn() }));

const hero = (extra: Partial<Hero> = {}): Hero => ({ kind: "ninja", name: "Kaze", victories: 0, fullness: 50, energy: 100, sleeping: false, sleepLeftMs: 0, ...extra });
const fakeStage = () => ({ setWorld: vi.fn(), setHero: vi.fn(), setSleeping: vi.fn(), setMonster: vi.fn(), play: vi.fn(), shine: vi.fn(), defeat: vi.fn(), resize: vi.fn(), run: vi.fn(), dispose: vi.fn() });
let stage: ReturnType<typeof fakeStage>;

beforeEach(() => {
  localStorage.clear();
  stage = fakeStage();
  vi.mocked(loader.loadStage).mockResolvedValue(stage as unknown as HeroStage);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const camp = async (h: Hero, xp = 0) => {
  const onHero = vi.fn();
  const show = vi.fn();
  render(<KidHero hero={h} xp={xp} onHero={onHero} show={show} />);
  await waitFor(() => expect(stage.setHero).toHaveBeenCalled());
  return { onHero, show };
};

describe("choisir son héros", () => {
  it("demande un personnage et un nom avant de commencer", async () => {
    const chosen = vi.spyOn(api, "chooseHero").mockResolvedValue({ hero: hero({ kind: "fairy", name: "Lila" }) });
    const onHero = vi.fn();
    render(<KidHero hero={null} xp={0} onHero={onHero} show={vi.fn()} />);
    const go = screen.getByRole("button", { name: "Commencer l'aventure" }) as HTMLButtonElement;
    expect(go.disabled).toBe(true);
    fireEvent.click(screen.getByRole("radio", { name: /Fée/ }));
    fireEvent.change(screen.getByLabelText("Son nom"), { target: { value: " Lila " } });
    fireEvent.click(go);
    await waitFor(() => expect(onHero).toHaveBeenCalledWith(hero({ kind: "fairy", name: "Lila" })));
    expect(chosen).toHaveBeenCalledWith("fairy", "Lila");
  });
  it("n'envoie rien sans nom, et se laisse annuler", () => {
    const onChoose = vi.fn();
    const onCancel = vi.fn();
    render(<HeroChoice hero={hero({ name: "" })} xp={0} onChoose={onChoose} onCancel={onCancel} />);
    fireEvent.submit(screen.getByRole("button", { name: "Je valide" }).closest("form") as HTMLElement);
    expect(onChoose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Annuler" }));
    expect(onCancel).toHaveBeenCalled();
  });
  it("change de héros depuis le camp", async () => {
    vi.spyOn(api, "chooseHero").mockResolvedValue({ hero: hero({ kind: "knight" }) });
    const { onHero } = await camp(hero());
    fireEvent.click(screen.getByRole("button", { name: "Changer de héros ou de nom" }));
    fireEvent.click(screen.getByRole("radio", { name: /Chevalier/ }));
    fireEvent.click(screen.getByRole("button", { name: "Je valide" }));
    await waitFor(() => expect(onHero).toHaveBeenCalled());
    expect(screen.getByRole("button", { name: "Combattre" })).toBeTruthy();
  });
});

describe("le camp", () => {
  it("nourrit le héros et explique un refus", async () => {
    const feed = vi.spyOn(api, "heroFeed").mockResolvedValueOnce({ hero: hero({ fullness: 75 }) }).mockRejectedValueOnce(new ApiError(409, "Ton héros n'a plus faim")).mockRejectedValueOnce(new Error("x"));
    const { onHero, show } = await camp(hero());
    expect(screen.getByRole("meter", { name: "Repas" }).getAttribute("aria-valuenow")).toBe("50");
    const button = screen.getByRole("button", { name: "Donner à manger" });
    fireEvent.click(button);
    await waitFor(() => expect(stage.play).toHaveBeenCalledWith("eat"));
    expect(onHero).toHaveBeenCalledWith(hero({ fullness: 75 }));
    fireEvent.click(button);
    await waitFor(() => expect(show).toHaveBeenCalledWith("Ton héros n'a plus faim"));
    fireEvent.click(button);
    await waitFor(() => expect(show).toHaveBeenCalledWith("Oups"));
    expect(feed).toHaveBeenCalledTimes(3);
  });
  it("le couche et le réveille", async () => {
    const sleep = vi.spyOn(api, "heroSleep").mockResolvedValue({ hero: hero({ sleeping: true }) });
    const wake = vi.spyOn(api, "heroWake").mockResolvedValue({ hero: hero() });
    await camp(hero({ energy: 40 }));
    fireEvent.click(screen.getByRole("button", { name: "Faire dormir" }));
    expect(sleep).toHaveBeenCalled();
    cleanup();
    await camp(hero({ sleeping: true, energy: 40, sleepLeftMs: 600_000 }));
    expect(screen.getByText("Encore 10 minutes de sommeil")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Donner à manger" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Combattre" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Réveiller" }));
    expect(wake).toHaveBeenCalled();
  });
  it("saute quand on le touche, montre son évolution et ses techniques", async () => {
    await camp(hero({ victories: 2 }), 70);
    await waitFor(() => { fireEvent.pointerDown(document.querySelector(".h-scene") as Element); expect(stage.play).toHaveBeenCalledWith("jump"); });
    expect(screen.getByText("Ninja du clan rouge")).toBeTruthy();
    expect(screen.getByText("Lame d'acier")).toBeTruthy();
    expect(screen.getByText("Pluie d'étoiles")).toBeTruthy();
    expect(screen.getAllByText("???")).toHaveLength(7);
    expect(screen.getByText("2 monstres battus · Force 80")).toBeTruthy();
  });
  it("fête un nouveau niveau une seule fois", async () => {
    localStorage.setItem("oe.kid.seenHeroLevel", "1");
    await camp(hero(), 60);
    expect(screen.getByRole("dialog", { name: "Ton héros évolue !" }).textContent).toContain("Ninja du clan rouge");
    await waitFor(() => expect(stage.shine).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: "Continuer l'aventure" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    cleanup();
    await camp(hero(), 60);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("le combat", () => {
  it("gagne à force de coups et compte la victoire", async () => {
    const win = vi.spyOn(api, "heroWin").mockResolvedValue({ hero: hero({ victories: 1, energy: 80 }) });
    const { onHero, show } = await camp(hero());
    fireEvent.click(screen.getByRole("button", { name: "Combattre" }));
    const special = () => screen.getByRole("button", { name: /Coup éclair/ }) as HTMLButtonElement;
    expect(special().disabled).toBe(true);
    await waitFor(() => expect(stage.setMonster).toHaveBeenCalledWith(expect.objectContaining({ rank: 0 })));
    vi.useFakeTimers();
    // 180 points de vie : cinq coups à 10, puis la technique à 30, et on recommence
    for (let i = 0; i < 5; i++) fireEvent.click(screen.getByRole("button", { name: "Attaquer !" }));
    expect(screen.getByRole("meter", { name: "Vie du monstre" }).getAttribute("aria-valuenow")).toBe("130");
    fireEvent.click(special());
    expect(stage.play).toHaveBeenLastCalledWith("special");
    expect(special().disabled).toBe(true);
    for (let i = 0; i < 10; i++) fireEvent.pointerDown(document.querySelector(".h-scene") as Element);
    expect(screen.getByText("Victoire !")).toBeTruthy();
    expect(stage.defeat).toHaveBeenCalledTimes(1);
    fireEvent.pointerDown(document.querySelector(".h-scene") as Element);
    await act(async () => { await vi.advanceTimersByTimeAsync(1200); });
    expect(win).toHaveBeenCalledExactlyOnceWith(0);
    expect(onHero).toHaveBeenCalledWith(hero({ victories: 1, energy: 80 }));
    expect(show).toHaveBeenCalledWith("Victoire contre Gloutongelée de la forêt ! 1 victoire en tout.");
    expect(screen.getByRole("button", { name: "Combattre" })).toBeTruthy();
  });
  it("se quitte sans rien perdre", () => {
    const onLeave = vi.fn();
    render(<HeroFight hero={hero({ victories: 4 })} xp={40} onWin={vi.fn()} onLeave={onLeave} />);
    expect(screen.getByRole("heading", { name: "Roi Golem de la forêt" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Revenir au camp" }));
    expect(onLeave).toHaveBeenCalled();
  });
});

describe("la fenêtre 3D", () => {
  it("reste jouable sans 3D", async () => {
    vi.mocked(loader.loadStage).mockRejectedValue(new Error("pas de WebGL"));
    render(<HeroScene kind="ninja" stage={1} world={0} label="Kaze" />);
    expect(await screen.findByText(/ne peut pas afficher la 3D/)).toBeTruthy();
  });
  it("éteint la scène en partant, même si elle arrive trop tard", async () => {
    const view = render(<HeroScene kind="ninja" stage={1} world={0} label="Kaze" />);
    await waitFor(() => expect(stage.run).toHaveBeenCalled());
    view.unmount();
    expect(stage.dispose).toHaveBeenCalledTimes(1);
    const late = render(<HeroScene kind="ninja" stage={1} world={0} label="Kaze" />);
    late.unmount();
    await waitFor(() => expect(stage.dispose).toHaveBeenCalledTimes(2));
  });
});

describe("le camp du royaume dans l'onglet Héros", () => {
  const working = { ...FRESH, camp: { ...FRESH.camp, since: Date.now() - FIND_MS * 3.5 } };
  beforeEach(resetStreet);
  it("reste caché tant que l'on n'a pas joué au royaume", () => {
    const { container } = render(<HeroCamp />);
    expect(container.innerHTML).toBe("");
  });
  it("montre les trouvailles, ouvre le coffre et garde la partie", async () => {
    keepSave(working);
    await camp(hero());
    expect(await screen.findByText("Ton aventurier a rapporté 3 trouvailles.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Partir à l'aventure" }).getAttribute("href")).toBe("/rue");
    fireEvent.click(screen.getByRole("button", { name: "Voir le coffre" }));
    fireEvent.click(screen.getByRole("button", { name: "Ouvrir le coffre (3)" }));
    expect(Object.keys(streetNow().save.bag).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Fermer" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Ton aventurier travaille pendant que tu ne joues pas.")).toBeTruthy();
  });
});
