import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { existsSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setMuted } from "../src/ui/scene/sound";
import { LEVELS } from "../src/ui/street/missions";
import { valueOf } from "../src/ui/street/recolte/abacus";
import { beatsOf, berriesOf, COURSES, EXERCISES, lastsOf, markSeen, sceneAt, seen, TOPICS, topicOf, TRAY } from "../src/ui/street/recolte/course";
import { Course } from "../src/ui/street/recolte/CoursePanel";
import { Fishing } from "../src/ui/street/recolte/FishingPanel";
import { useCourse } from "../src/ui/street/recolte/useCourse";

let frames = new Map<number, FrameRequestCallback>(), next = 0, time = 0;
const played: string[] = [];
beforeEach(() => {
  frames = new Map(); time = 1000; played.length = 0; localStorage.clear();
  vi.stubGlobal("requestAnimationFrame", (run: FrameRequestCallback) => { frames.set(++next, run); return next; });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
  vi.stubGlobal("Audio", class { volume = 1; loop = false; constructor(url: string) { played.push(url); } play() { return Promise.resolve(); } pause() { /* rien */ } });
  setMuted(false);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
/** Fait passer du temps, image par image. */
const pass = (seconds: number): void => { for (let i = 0; i < seconds * 10; i++) act(() => { time += 100; const now = [...frames.values()]; frames.clear(); now.forEach((run) => run(time)); }); };
const button = (name: string | RegExp): HTMLElement => screen.getByRole("button", { name });
const sum = (): string | null => screen.getByTestId("course-sum").textContent;

describe("cours de calcul : les règles", () => {
  const numbers = (text: string): number[] => (text.match(/\d+/g) ?? []).map(Number);
  it("chaque phrase a sa voix enregistrée", () => {
    const ids = [...TOPICS.flatMap((t) => [...COURSES[t].map((b) => b.id), EXERCISES[t].id]), "aide", "bravo"];
    expect(ids.filter((id) => !existsSync(`${__dirname}/../public/rue/voix/cours-${id}.mp3`))).toEqual([]);
  });
  it("les gestes tombent pendant la phrase, et tous les calculs écrits sont justes", () => {
    for (const beat of TOPICS.flatMap((t) => COURSES[t])) for (const step of beat.steps) {
      expect(step.at, beat.id).toBeLessThanOrEqual(beat.secs);
      const [left = "", right = ""] = (step.sum ?? "").split(" = "), [a = 0, ...rest] = numbers(left);
      if (!right || right === "?" || left.includes("et")) continue;
      expect(rest.reduce((n, b) => (left.includes("×") ? n * b : left.includes("−") ? n - b : n + b), a), step.sum).toBe(Number(right));
    }
  });
  it.each([["boulier", 12], ["plus", 12], ["moins", 7], ["fois", 84]] as const)("%s : le boulier finit sur %i", (topic, value) => {
    const beats = beatsOf(topic, "ce1"), end = sceneAt(beats, lastsOf(beats) + 1);
    expect([valueOf(end.board), end.beat, end.finger]).toEqual([value, beats.length, null]);
  });
  it("les CP n'ont pas le grand calcul de la multiplication", () => {
    const beats = beatsOf("fois", "cp");
    expect(valueOf(sceneAt(beats, lastsOf(beats)).board)).toBe(12);
    expect(beats.length).toBe(COURSES.fois.length - 2);
  });
  it("le doigt arrive avant la boule, puis la boule bouge", () => {
    const beats = beatsOf("boulier", "cp"), from = lastsOf(beats.slice(0, 3));
    expect(sceneAt(beats, from + 1)).toMatchObject({ finger: null, sum: "" });
    expect([sceneAt(beats, from + 1.4).finger, valueOf(sceneAt(beats, from + 1.4).board)]).toEqual([[0, "fives", 0], 0]);
    expect([sceneAt(beats, from + 1.8).finger, valueOf(sceneAt(beats, from + 1.8).board)]).toEqual([[0, "fives", 0], 5]);
  });
  it("l'échange de la soustraction ne change pas le nombre", () => {
    const beats = beatsOf("moins", "cp"), from = lastsOf(beats.slice(0, 3));
    expect([1, 4].map((t) => valueOf(sceneAt(beats, from + t).board))).toEqual([12, 12]);
  });
  it("les myrtilles tiennent sur le plateau et changent de paquet sans changer de numéro", () => {
    const heaps = TOPICS.flatMap((t) => COURSES[t].flatMap((b) => b.steps.flatMap((s) => (s.heap ? [s.heap] : []))));
    for (const heap of heaps) for (const b of berriesOf(heap)) expect(b.x >= 0 && b.x <= TRAY - 1 && b.y <= 1).toBe(true);
    const before = berriesOf({ packs: [7, 5], second: 7 }), after = berriesOf({ packs: [10, 2], second: 7 });
    expect([before.length, after.length, before[7]?.second, after[7]?.y]).toEqual([12, 12, true, 1]);
    expect(berriesOf({ packs: [8], gone: 3 }).filter((b) => b.gone)).toHaveLength(3);
  });
  it("retient les cours vus, et trouve le cours d'un calcul", () => {
    expect(seen("plus")).toBe(false);
    markSeen("plus"); markSeen("plus"); markSeen("fois");
    expect([seen("plus"), seen("fois"), seen("moins"), localStorage.getItem("oe.rue.cours")]).toEqual([true, true, false, "plus,fois"]);
    expect((["+", "−", "×"] as const).map(topicOf)).toEqual(["plus", "moins", "fois"]);
  });
});

describe("cours de calcul : l'écran", () => {
  it.each(LEVELS)("déroule la démonstration puis laisse l'enfant essayer (%s)", (grade) => {
    const onEnd = vi.fn();
    render(<Course topic="plus" grade={grade} onEnd={onEnd} />);
    pass(5);
    expect(sum()).toBe("7 + 5 = ?");
    pass(8);
    expect(sum()).toBe("10 + 2 = ?");
    pass(20);
    expect(played.filter((f) => f.includes("cours-"))).toEqual([1, 2, 3, 4, 5, 6, "toi"].map((n) => `/rue/voix/cours-plus-${n}.mp3`));
    expect(played).toContain("/rue/son/boule.mp3");
    expect(screen.getByRole("status").textContent).toContain("Tu as déjà 6");
    fireEvent.click(button("Aide-moi"));
    expect(document.querySelectorAll(".glow")).toHaveLength(3);
    fireEvent.click(button("unités, boule du bas 4"));
    expect([sum(), screen.getByRole("status").textContent]).toEqual(["6 + 3 = 9", expect.stringContaining("Bravo")]);
    expect(played).toEqual(expect.arrayContaining(["/rue/voix/cours-aide.mp3", "/rue/voix/cours-bravo.mp3", "/rue/son/prise.mp3"]));
    fireEvent.click(button("J'ai compris !"));
    expect(onEnd).toHaveBeenCalledTimes(1);
  });
  it("pause, reprise de la phrase, retour au début, autre cours", () => {
    render(<Course topic="moins" grade="cp" onEnd={vi.fn()} />);
    pass(6);
    fireEvent.click(button("Pause"));
    pass(5);
    expect(sum()).toBe("8 − 3 = ?");
    fireEvent.click(button("Continuer"));
    pass(3);
    expect(sum()).toBe("8 − 3 = 5");
    expect(played.filter((f) => f.endsWith("moins-2.mp3"))).toHaveLength(2);
    fireEvent.click(button("Au début"));
    expect(sum()).toBe("");
    fireEvent.click(screen.getByRole("tab", { name: "Le boulier" }));
    fireEvent.click(button("À moi !"));
    expect([sum(), seen("boulier"), seen("moins")]).toEqual(["8", true, true]);
    for (let i = 0; i < 6; i++) fireEvent.click(button("dizaines, boule du bas 1"));
    expect(document.querySelectorAll(".glow")).toHaveLength(4);
    fireEvent.click(button("Revoir le cours"));
    expect(button("Pause")).toBeTruthy();
    expect(useCourse).toBeTypeOf("function");
  });
});

describe("le cours pendant la pêche", () => {
  it("s'ouvre la première fois, arrête le temps, puis revient avec « ? » sur le calcul affiché", () => {
    const onChange = vi.fn();
    render(<Fishing grade="cp" biome="prairie" level={1} roll={() => 0.1} onEnd={vi.fn()} onChange={onChange} />);
    expect(screen.getByRole("dialog", { name: "Mini-cours : Le boulier" })).toBeTruthy();
    pass(5);
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ stage: "wait", t: 0 }));
    fireEvent.click(button("Fermer"));
    pass(2.5);
    fireEvent.click(button("Tirer !"), { detail: 0 });
    fireEvent.click(button("unités, boule du bas 4"));
    expect(button("Voir le cours").className).toContain("fresh");
    fireEvent.click(button("Voir le cours"));
    expect(screen.getByRole("dialog", { name: "Mini-cours : Ajouter" })).toBeTruthy();
    expect(screen.getByRole("dialog", { name: "Pêche" }).hasAttribute("inert")).toBe(true);
    fireEvent.click(button("Fermer"));
    expect([button("C'est 4 !"), button("Voir le cours").className.includes("fresh")]).toEqual([expect.anything(), false]);
  });
  it("ne s'ouvre pas quand le lac est encore trop fort, ni la fois suivante", () => {
    render(<Fishing grade="cp" biome="desert" level={1} onEnd={vi.fn()} />);
    expect(screen.queryByRole("dialog", { name: /Mini-cours/ })).toBeNull();
    cleanup();
    markSeen("boulier");
    render(<Fishing grade="cp" biome="prairie" level={1} onEnd={vi.fn()} />);
    expect(screen.queryByRole("dialog", { name: /Mini-cours/ })).toBeNull();
  });
});
