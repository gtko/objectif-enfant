import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Coach } from "../src/ui/street/coach/Coach";
import { type Coach as Mind, lessonOf, LESSONS, LOST_AFTER, openCoach, showsWay, type Sight, startAt, watch } from "../src/ui/street/coach/lessons";
import { castTrail, MARKS, marksAt } from "../src/ui/street/coach/trail";
import { radar, resetStreet, tell } from "../src/ui/street/link";
import { FRESH } from "../src/ui/street/quest";
import { goalFile } from "../src/ui/street/reading/aloud";
import { isRecorded } from "../src/ui/street/reading/beats";

const voice = vi.hoisted(() => ({ say: vi.fn(), hush: vi.fn(), sfx: vi.fn(), speaking: vi.fn(() => false), heardOf: () => null, lengthOf: () => 1 }));
vi.mock("../src/ui/street/voice", () => voice);
const sight: Sight = { hero: { x: 0, z: 0 }, yaw: 0, far: 40, goal: "Va parler à Capucine", near: false, busy: false, talking: false };
const after = (mind: Mind, times: number, next: (i: number) => Partial<Sight>, dt = 0.25): Mind => { let now = mind; for (let i = 0; i < times; i++) now = watch(now, { ...sight, ...next(i) }, dt); return now; };

describe("les premiers gestes", () => {
  it("marcher, regarder, suivre le chemin, parler : chaque geste réussi amène le suivant", () => {
    let mind = openCoach(0);
    expect(lessonOf(after(mind, 20, () => ({})))?.id).toBe("marche");
    mind = after(mind, 8, (i) => ({ hero: { x: i, z: 0 } }));
    expect(lessonOf(mind)?.id).toBe("regarde");
    mind = after(mind, 8, (i) => ({ hero: { x: 7, z: 0 }, yaw: i * 0.3 }));
    expect([lessonOf(mind)?.id, showsWay(mind)]).toEqual(["fleche", true]);
    mind = after(mind, 1, () => ({ near: true }));
    expect(lessonOf(mind)?.id).toBe("parle");
    mind = after(mind, 1, () => ({ talking: true, busy: true }));
    expect([lessonOf(mind), showsWay(mind)]).toEqual([null, false]);
  });
  it("être déplacé d'un coup n'est pas marcher", () => {
    expect(after(openCoach(0), 6, (i) => ({ hero: { x: i * 100, z: 0 } })).step).toBe(0);
  });
  it("on reprend où l'on en était ; qui a déjà joué connaît les gestes", () => {
    expect([startAt(null, false), startAt("2", false), startAt("99", false), startAt("oups", false), startAt(null, true)]).toEqual([0, 2, LESSONS.length, 0, LESSONS.length]);
  });
  it("chaque geste a sa voix enregistrée", () => {
    for (const { touch, keys } of LESSONS) expect([isRecorded(goalFile(touch)), isRecorded(goalFile(keys))], touch).toEqual([true, true]);
  });
});

describe("l'enfant qui cherche", () => {
  const long = LOST_AFTER * 4 + 8, wise = openCoach(LESSONS.length);
  it("sans s'approcher du but, le chemin s'allume ; un nouveau but l'éteint", () => {
    const lost = after(wise, long, () => ({}));
    expect(showsWay(lost)).toBe(true);
    expect(showsWay(after(lost, 1, () => ({ far: 10 })))).toBe(true);
    expect(showsWay(after(lost, 1, () => ({ goal: "Va parler à Petit Colin" })))).toBe(false);
  });
  it("on le laisse tranquille s'il avance, s'il est occupé, ou s'il n'a pas de but", () => {
    expect(showsWay(after(wise, long, (i) => ({ far: 400 - i })))).toBe(false);
    expect(showsWay(after(wise, long, () => ({ busy: true })))).toBe(false);
    expect(showsWay(after(wise, long, () => ({ far: null })))).toBe(false);
  });
});

describe("le chemin lumineux", () => {
  it("les flèches vont du héros vers le but, sans le dépasser", () => {
    const marks = marksAt(0.4, 6);
    expect(marks).toHaveLength(MARKS);
    expect(marks.filter((m) => m.force > 0).every((m) => m.along < 6)).toBe(true);
    expect(marks.some((m) => m.force > 0.5)).toBe(true);
  });
  it("il s'allume et s'efface en douceur, posé sur le sol", () => {
    const trail = castTrail(), from = { x: 0, z: 0 }, floor = vi.fn(() => 3);
    trail.show(from, null, floor, 0.1);
    expect([trail.root.visible, floor.mock.calls.length]).toEqual([false, 0]);
    trail.show(from, { x: 0, z: 20 }, floor, 0.2);
    expect(trail.root.visible).toBe(true);
    expect(trail.root.instanceMatrix.array[13]).toBeCloseTo(3.06);
    trail.show(from, from, floor, 0.1);
    for (let i = 0; i < 6; i++) trail.show(from, null, floor, 0.1);
    expect(trail.root.visible).toBe(false);
  });
});

describe("<Coach>", () => {
  const goal = "Va parler à Maître Froment", fast = (ms: number): void => { act(() => { vi.advanceTimersByTime(ms); }); };
  beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); resetStreet(); voice.say.mockClear(); Object.assign(radar, { hero: { x: 0, z: 0 }, yaw: 0, target: { kind: "npc", at: { x: 0, z: 30 }, top: 2 } }); });
  afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });
  it("montre et lit le geste, félicite, puis passe au suivant et s'en souvient", () => {
    render(<Coach goal={goal} level="cp" busy={false} />);
    fast(300);
    expect(screen.getByRole("status").textContent).toContain("pour");
    expect(voice.say).toHaveBeenLastCalledWith("but-appuie-sur-les-fleches-pour-marcher", "conteur");
    for (let i = 1; i < 8; i++) { radar.hero = { x: i, z: 0 }; fast(250); }
    expect(screen.getByText("Bravo !")).toBeTruthy();
    fast(1500);
    expect(screen.queryByText("Bravo !")).toBeNull();
    expect(voice.say).toHaveBeenLastCalledWith("but-glisse-la-souris-pour-regarder", "conteur");
    expect(localStorage.getItem("oe.rue.lecons")).toBe("1");
  });
  it("avec les doigts, il parle du rond et de l'écran", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    render(<Coach goal={goal} level="cp" busy={false} />);
    fast(300);
    expect(voice.say).toHaveBeenLastCalledWith("but-fais-glisser-le-rond-pour-marcher", "conteur");
  });
  it("à celui qui sait jouer, il lit chaque nouvelle consigne une fois, et la redit quand il cherche", () => {
    tell({ save: { ...FRESH, tale: 3 } });
    const { rerender, container, unmount } = render(<Coach goal={goal} level="cp" busy={false} />);
    voice.speaking.mockReturnValueOnce(true);
    fast(2000);
    expect(container.textContent).toBe("");
    expect(voice.say.mock.calls).toEqual([["but-va-parler-a-maitre-froment", "conteur"]]);
    fast((LOST_AFTER + 2) * 1000);
    expect([voice.say.mock.calls.length, radar.trail]).toEqual([2, true]);
    rerender(<Coach goal="Va parler à Capucine" level="cp" busy={false} />);
    fast(600);
    expect([voice.say.mock.calls.length, radar.trail]).toEqual([3, false]);
    unmount();
    expect(radar.trail).toBe(false);
  });
  it("sans mémoire sur l'appareil, il montre quand même les gestes", () => {
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("interdit"); }, setItem: () => { throw new Error("interdit"); } });
    render(<Coach goal={goal} level="cp" busy={false} />);
    for (let i = 0; i < 9; i++) { radar.hero = { x: i, z: 0 }; fast(250); }
    expect(screen.getByText("Bravo !")).toBeTruthy();
  });
});
