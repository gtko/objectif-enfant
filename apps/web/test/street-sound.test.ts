// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setMuted } from "../src/ui/scene/sound";
import { resetStreet, tell } from "../src/ui/street/link";
import type { Cast } from "../src/ui/street/roster";
import { openEars } from "../src/ui/street/sound/ears";
import { hear, quiet, tread } from "../src/ui/street/sound/scape";
import { bedOf, floorOf, HUSH, type Jukebox, type Scene, START, stepFile, turnTo, tunesOf } from "../src/ui/street/sound/score";
import { hush, say } from "../src/ui/street/voice";

const TOWN: Scene = { biome: "prairie", town: true, night: false, fight: false, sea: false };
class FakeAudio {
  static made: FakeAudio[] = [];
  volume = 1; currentTime = 0; duration = 24; ended = false; paused = false; playbackRate = 1;
  constructor(readonly src: string) { FakeAudio.made.push(this); }
  async play(): Promise<void> { this.paused = false; }
  pause(): void { this.paused = true; }
}
const playing = (): string[] => FakeAudio.made.filter((a) => !a.paused && !a.ended).map((a) => a.src.replace(/^\/rue\/(son|voix)\/|\.mp3$/g, "")), last = (part: string): FakeAudio => FakeAudio.made.filter((a) => a.src.includes(part)).at(-1) as FakeAudio;
const live = (scene: Scene, seconds: number): void => { for (let i = 0; i < seconds * 20; i++) hear(scene, 0.05); };
beforeEach(() => { FakeAudio.made = []; localStorage.clear(); vi.stubGlobal("Audio", FakeAudio); vi.spyOn(Math, "random").mockReturnValue(0); });
afterEach(() => { quiet(); hush(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("ce qu'il faut entendre", () => {
  it("un fond par endroit, un air qui va avec", () => {
    const beds = [TOWN, { ...TOWN, town: false }, { ...TOWN, town: false, sea: true }, { ...TOWN, night: true }, { ...TOWN, town: false, biome: "marais" as const }].map(bedOf);
    expect(beds).toEqual(["ville", "prairie", "mer", "nuit", "marais"]);
    expect([tunesOf(TOWN), tunesOf({ ...TOWN, biome: "desert" }), tunesOf({ ...TOWN, fight: true })]).toEqual([["village", "place"], ["desert", "place"], ["chasse"]]);
  });
  it("un air, un long silence, puis un autre air", () => {
    const go = (box: Jukebox, dt: number, ended = false): Jukebox => turnTo(box, TOWN, { dt, ended, luck: 0 });
    let box = go(START, 2);
    expect(box.tune).toBe("village");
    expect(go(box, 60).tune).toBe("village");
    box = go(box, 0.1, true);
    expect([box.tune, box.rest]).toEqual([null, HUSH.town[0]]);
    box = go(box, 30);
    expect(box.tune).toBeNull();
    expect(go(box, 20).tune).toBe("place");
  });
  it("la musique du combat vient avec le combat, et s'en va cinq secondes après", () => {
    let box = turnTo({ ...START, tune: "village" }, { ...TOWN, fight: true }, { dt: 0.1, ended: false, luck: 0 });
    expect(box.tune).toBe("chasse");
    box = turnTo(box, TOWN, { dt: 4, ended: false, luck: 0 });
    expect(box.tune).toBe("chasse");
    expect(turnTo(box, TOWN, { dt: 2, ended: false, luck: 0 })).toMatchObject({ tune: null, rest: 12 });
  });
  it("les pas changent avec le sol, jamais deux fois le même", () => {
    expect([floorOf("prairie", true), floorOf("prairie", false), floorOf("montagne", false)]).toEqual(["pierre", "herbe", "neige"]);
    expect(stepFile("pierre", "pas-pierre-1", 0)).toBe("pas-pierre-2");
    expect(stepFile("boue", "pas-boue-1", 0.5)).toBe("pas-boue-1");
  });
});

describe("le mélange", () => {
  it("monte doucement, change de fond en fondu, et la boucle se recouvre", () => {
    live(TOWN, 0.2);
    expect(last("lieu-ville").volume).toBeLessThan(0.08);
    live(TOWN, 8);
    expect(playing()).toEqual(["lieu-ville", "village"]);
    expect(last("lieu-ville").volume).toBeCloseTo(0.3, 1);
    last("lieu-ville").currentTime = 22;
    live(TOWN, 0.1);
    expect(playing().filter((f) => f === "lieu-ville")).toHaveLength(2);
    live({ ...TOWN, town: false }, 9);
    expect(playing()).toEqual(["village", "lieu-prairie"]);
    last("village").ended = true;
    live({ ...TOWN, town: false }, 1);
    expect(playing()).toEqual(["lieu-prairie"]);
  });
  it("s'efface sous une voix, et se tait quand le son est coupé", () => {
    live(TOWN, 8);
    say("m1-ask", "baker");
    live(TOWN, 8);
    expect(last("village").volume).toBeCloseTo(0.13 * 0.35, 2);
    expect(last("m1-ask").volume).toBe(1);
    setMuted(true);
    live(TOWN, 0.1);
    tread("herbe");
    expect(playing()).toEqual(["m1-ask"]);
  });
  it("un pas s'entend à peine", () => {
    tread("sable");
    tread("sable");
    expect(FakeAudio.made.map((a) => a.src)).toEqual(["/rue/son/pas-sable-1.mp3", "/rue/son/pas-sable-2.mp3"]);
    expect(Math.max(...FakeAudio.made.map((a) => a.volume))).toBeLessThan(0.14);
  });
});

describe("les oreilles du jeu", () => {
  it("suivent le héros : rien avant de jouer, puis la ville, la mer, le combat", () => {
    resetStreet();
    const wide = { inside: (p: { z: number }) => p.z < 26, height: () => 0, water: (p: { x: number }) => (p.x < -590 ? 5 : -9) }, ears = openEars({ town: { wide } } as unknown as Cast), at = { x: 0, z: 0 }, wait = (spot: { x: number; z: number }, seconds: number): void => { for (let i = 0; i < seconds * 20; i++) ears.listen(spot, 0.05); };
    wait(at, 1);
    expect(playing()).toEqual([]);
    tell({ playing: true });
    wait(at, 3);
    expect(playing()).toEqual(["lieu-ville", "village"]);
    wait({ x: -580, z: 90 }, 9);
    expect(playing()).toContain("lieu-mer");
    tell({ foe: 0.5 });
    wait({ x: -580, z: 90 }, 1);
    expect(playing()).toContain("chasse");
    ears.step(at);
    ears.step({ x: -100, z: 90 });
    expect(FakeAudio.made.slice(-2).map((a) => a.src)).toEqual(["/rue/son/pas-pierre-1.mp3", "/rue/son/pas-herbe-1.mp3"]);
    tell({ playing: false });
    wait(at, 0.1);
    expect(playing().filter((f) => !f.startsWith("pas"))).toEqual([]);
    resetStreet();
  });
});
