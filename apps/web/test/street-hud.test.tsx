import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Guide } from "../src/ui/street/GuideHud";
import { buy, drink, pick, radar, resetStreet, speakTo, store, streetNow, tell } from "../src/ui/street/link";
import { FIRST_LOOK } from "../src/ui/street/kid/look";
import { FRESH, type Save } from "../src/ui/street/quest";
import { hasSave, keepSave, readSave } from "../src/ui/street/save";
import { Shop } from "../src/ui/street/ShopPanel";
import { Speech } from "../src/ui/street/Speech";
import { hush, lipsOf, music, say, sfx } from "../src/ui/street/voice";
import { Welcome } from "../src/ui/street/Welcome";

class FakeAudio {
  static made: FakeAudio[] = [];
  volume = 1; loop = false; currentTime = 0; pause = vi.fn(); play = vi.fn(async () => undefined);
  constructor(readonly src: string) { FakeAudio.made.push(this); }
}
const heard = (): string[] => FakeAudio.made.map((a) => a.src);
beforeEach(() => { hush(); music(null); vi.stubGlobal("Audio", FakeAudio); FakeAudio.made = []; localStorage.clear(); resetStreet(); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("voix et musique", () => {
  it("la bouche suit l'enregistrement, la musique baisse pendant qu'on parle", () => {
    music("village");
    const [song] = FakeAudio.made as [FakeAudio];
    expect(song.loop).toBe(true);
    const full = song.volume;
    say("m1-ask", "baker");
    expect(song.volume).toBeLessThan(full);
    const voice = FakeAudio.made[1] as FakeAudio, opens = Array.from({ length: 40 }, (_, i) => { voice.currentTime = i / 20; return lipsOf("baker")?.open ?? 0; });
    expect(Math.max(...opens)).toBeGreaterThan(0.5);
    expect(Math.min(...opens)).toBeLessThan(0.3);
    expect(lipsOf("seller")).toBeNull();
    voice.currentTime = 999;
    expect(lipsOf("baker")).toBeNull();
    hush();
    expect(voice.pause).toHaveBeenCalled();
    expect(song.volume).toBe(full);
    music("village");
    expect(song.play).toHaveBeenCalledTimes(2);
    music("chasse");
    expect(song.pause).toHaveBeenCalled();
  });
  it("son coupé : rien ne joue, mais les lèvres bougent quand même", () => {
    localStorage.setItem("oe.sound", "off");
    music("village");
    sfx("pas");
    say("m1-ask", "baker");
    expect(heard()).toEqual([]);
    expect(lipsOf("baker")).not.toBeNull();
  });
  it("sans lecteur audio, aucun plantage", () => {
    vi.stubGlobal("Audio", undefined);
    expect(() => { say("m1-ask", "baker"); music("village"); sfx("epee"); }).not.toThrow();
  });
});

describe("partie gardée sur l'appareil", () => {
  it("fait l'aller-retour, et repart à zéro si le contenu est abîmé", () => {
    expect(hasSave()).toBe(false);
    const save: Save = { ...FRESH, coins: 12, owned: ["axe"], level: "college" };
    keepSave(save);
    expect(hasSave()).toBe(true);
    expect(readSave()).toEqual(save);
    for (const bad of ["{", '{"coins":-4}', '{"level":"cm2"}', '{"owned":3}']) { localStorage.setItem("oe.rue.save", bad); expect(readSave()).toEqual(FRESH); }
  });
});

describe("dialogue et boutique", () => {
  it("parler lance la voix ; répondre fait gagner des écus", () => {
    store({ ...FRESH, step: "carry" });
    act(() => speakTo("seller"));
    const line = streetNow().line;
    if (!line) throw new Error("pas de dialogue");
    const { rerender } = render(<Speech line={line} level="cp" />);
    fireEvent.click(screen.getByRole("button", { name: "11" }));
    rerender(<Speech line={streetNow().line ?? line} level="cp" />);
    expect(screen.getByText(/7 pommes rouges/).className).toBe("st-recall");
    fireEvent.click(screen.getByRole("button", { name: "Réécouter" }));
    fireEvent.click(screen.getByRole("button", { name: "12" }));
    expect(streetNow().save.coins).toBe(6);
    expect(heard()).toEqual(["/rue/voix/m1-cp.mp3", "/rue/voix/seller-again.mp3", "/rue/voix/seller-again.mp3", "/rue/son/ecus.mp3", "/rue/voix/m1-thanks.mp3"]);
    pick({ do: "close" });
    expect(streetNow().line).toBeNull();
  });
  it("montre ce qui manque, ce qui est porté, et le sac plein", () => {
    store({ ...FRESH, coins: 50, potions: 5, owned: ["red", "green"], worn: { cloth: "red" } });
    render(<Shop save={streetNow().save} />);
    expect(screen.getByRole("button", { name: "Enlever : Tenue rubis" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Mettre : Tenue forêt" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sac plein : Potion de cœur" }).hasAttribute("disabled")).toBe(true);
    expect(screen.getByRole("button", { name: "Encore 10 écus : Hache de bronze" }).hasAttribute("disabled")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Acheter : Couronne" }));
    expect(streetNow().save).toMatchObject({ coins: 5, worn: { hat: "hat-crown", cloth: "red" } });
    tell({ shop: true });
    fireEvent.click(screen.getByRole("button", { name: "Fermer" }));
    expect(streetNow().shop).toBe(false);
  });
  it("une potion rend deux cœurs, sans dépasser le maximum", () => {
    store({ ...FRESH, coins: 20 });
    buy("potion");
    buy("potion");
    drink();
    expect(streetNow().save.potions).toBe(2);
    tell({ hearts: 3 });
    drink();
    expect(streetNow()).toMatchObject({ hearts: 4, save: { potions: 1 } });
  });
});

describe("accueil", () => {
  it("l'épée se remplit, puis on choisit sa classe et on joue", () => {
    vi.useFakeTimers();
    keepSave({ ...FRESH, look: FIRST_LOOK });
    const { rerender } = render(<Welcome part={0.3} ready={false} save={FRESH} />);
    expect(screen.getByRole("progressbar").getAttribute("value")).toBe("30");
    const tip = document.querySelector(".st-tip")?.textContent;
    act(() => { vi.advanceTimersByTime(4300); });
    expect(document.querySelector(".st-tip")?.textContent).not.toBe(tip);
    fireEvent.click(screen.getByRole("radio", { name: "Collège" }));
    expect(streetNow().save.level).toBe("college");
    rerender(<Welcome part={1} ready save={{ ...FRESH, coins: 3 }} />);
    fireEvent.click(screen.getByRole("button", { name: "Continuer" }));
    expect(streetNow().playing).toBe(true);
    expect(heard()).toContain("/rue/son/village.mp3");
  });
});

describe("boussole et mini-carte", () => {
  const frames: FrameRequestCallback[] = [];
  const pen = new Proxy({} as Record<string, unknown>, { get: (kept, key: string) => (kept[key] ??= vi.fn()) });
  it("l'aiguille tourne vers le but et la carte se dessine", () => {
    vi.stubGlobal("requestAnimationFrame", (run: FrameRequestCallback) => frames.push(run));
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(pen as never);
    Object.assign(radar, { hero: { x: 0, z: 0 }, yaw: 0, target: null, way: null, houses: [[9, 8, 90, 6, 8]], folks: [{ x: 2, z: 2 }, { x: 80, z: 0 }], beasts: [{ x: 3, z: 0 }] });
    const swap = vi.fn();
    render(<Guide goal="Va parler à Lison" level="cp" swap="Chasse" onSwap={swap} />);
    const paint = (): void => frames.at(-1)?.(0);
    paint();
    expect(screen.getByTestId("far").textContent).toBe("");
    Object.assign(radar, { target: { kind: "npc", at: { x: 10, z: 0 }, top: 2 }, way: { x: 10, z: 0 } });
    paint();
    expect(screen.getByTestId("far").textContent).toBe("10 pas");
    expect(document.querySelector<HTMLElement>(".st-compass i")?.style.transform).toBe("rotate(90.0deg)");
    Object.assign(radar, { target: { kind: "npc", at: { x: 1, z: 0 }, top: 2 } });
    paint();
    expect(screen.getByTestId("far").textContent).toBe("Tu y es !");
    expect(pen.fillRect).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Chasse" }));
    expect(swap).toHaveBeenCalled();
  });
});
