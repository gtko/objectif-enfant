import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { goalFile, goalParts, readAloud } from "../src/ui/street/reading/aloud";
import { isSaid, spansOf } from "../src/ui/street/reading/beats";
import { Karaoke, score } from "../src/ui/street/reading/Karaoke";
import { cut, syllables } from "../src/ui/street/reading/syllables";
import { goals, script } from "../src/ui/street/tale/script";
import { heardOf, hush, repeat, say } from "../src/ui/street/voice";

/** Syllabes séparées par des tirets, sons de plusieurs lettres entre crochets, lettres muettes entre parenthèses. */
const show = (word: string): string => syllables(word).map((s) => s.map(({ text, kind }) => (kind === "mute" ? `(${text})` : text.length > 1 ? `[${text}]` : text)).join("")).join("-");

describe("découper un mot en syllabes et en sons", () => {
  it.each([
    ["chapeau", "[ch]a-p[eau]"], ["pain", "p[ain]"], ["Bonjour", "B[on]-j[ou]r"], ["pommes", "po-[mm](es)"], ["ananas", "a-na-na(s)"], ["lune", "lu-n(e)"], ["petit", "pe-ti(t)"],
    ["paille", "pa-[ill](e)"], ["soleil", "so-le[il]"], ["cueille", "c[ue]-[ill](e)"], ["grenouille", "gre-n[ou]-[ill](e)"], ["famille", "fa-mi-[ll](e)"], ["travail", "tra-va[il]"],
    ["compter", "c[om](p)-t[er]"], ["marché", "mar-[ch]é"], ["guêpe", "[gu]ê-p(e)"], ["pigeon", "pi-[ge][on]"], ["montagne", "m[on]-ta-[gn](e)"], ["lettre", "le-[tt]r(e)"], ["souffla", "s[ou]-[ff]la"],
    ["bien", "bi[en]"], ["pied", "pie(d)"], ["crier", "cri-[er]"], ["voyage", "vo-ya-g(e)"], ["huit", "(h)[ui]t"], ["homme", "(h)o-[mm](e)"], ["les", "l[es]"], ["nez", "n[ez]"], ["muguet", "mu-[gu][et]"],
  ])("%s", (word, wanted) => expect(show(word)).toBe(wanted));
  it("« ent » se tait dans les verbes, s'entend ailleurs", () => {
    expect(["chantent", "aiment", "étaient", "oublient"].map(show)).toEqual(["[ch][an]-t(ent)", "[ai]-m(ent)", "é-t[ai](ent)", "[ou]-bli(ent)"]);
    expect(["vent", "moment", "souvent", "vient"].map(show)).toEqual(["v[en](t)", "mo-m[en](t)", "s[ou]-v[en](t)", "vi[en](t)"]);
  });
  it("ne perd aucune lettre, dans aucune phrase du jeu", () => {
    for (const { text } of [...script(), ...goals()]) for (const chunk of text.split(/\s+/)) expect(cut(chunk).flat().map((g) => g.text).join("")).toBe(chunk);
  });
});

describe("caler le texte sur la voix", () => {
  it("les mots enregistrés se suivent, dans la durée de la phrase", () => {
    const { file, text } = script()[0] ?? { file: "", text: "" }, spans = spansOf(file, text.split(/\s+/));
    expect(spans).toHaveLength(text.split(/\s+/).filter(isSaid).length);
    expect(spans.every(([from, to], i) => to > from && from >= (spans[i - 1]?.[0] ?? 0))).toBe(true);
  });
  it("sans mesure, le temps se partage selon la longueur des mots", () => {
    const [short, long] = spansOf("inconnu", ["Va", "!", "maintenant"]);
    expect(long?.[0]).toBeGreaterThan(short?.[1] ?? 9);
    expect((long?.[1] ?? 0) - (long?.[0] ?? 0)).toBeGreaterThan((short?.[1] ?? 0) - (short?.[0] ?? 0));
  });
  it("la ponctuation ne s'allume jamais, les syllabes alternent", () => {
    const [first, mark] = score("Bravo !", "inconnu");
    expect(first?.pieces.map((p) => p.rank)).toEqual([0, 1]);
    expect(mark?.pieces.map((p) => [p.rank, p.from])).toEqual([[-1, Infinity]]);
  });
});

describe("à l'écran", () => {
  const frames: FrameRequestCallback[] = [], played: { src: string; currentTime: number; ended: boolean }[] = [];
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal("requestAnimationFrame", (run: FrameRequestCallback) => frames.push(run));
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
    vi.stubGlobal("Audio", class { currentTime = 0; ended = false; volume = 1; loop = false; constructor(public src: string) { played.push(this); } play() { return Promise.resolve(); } pause() { this.ended = true; } });
  });
  afterEach(() => { hush(); cleanup(); vi.unstubAllGlobals(); frames.length = played.length = 0; });

  it("chaque syllabe s'allume quand elle est dite ; un mot touché se répète", () => {
    const { file, text, who } = script()[0] ?? { file: "", text: "", who: "baker" as const }, [[from, to] = [0, 0]] = spansOf(file, text.split(/\s+/));
    render(<p><Karaoke text={text} file={file} level="cp" /></p>);
    const parts = [...document.querySelectorAll<HTMLElement>(".st-syl")], paint = (): void => act(() => frames.at(-1)?.(0));
    paint();
    expect(parts[0]?.dataset["at"]).toBe("");
    say(file, who);
    const voice = played.at(-1);
    if (!voice) throw new Error("pas de voix");
    voice.currentTime = from + 0.01;
    paint();
    expect([parts[0]?.dataset["at"], parts.at(-1)?.dataset["at"]]).toEqual(["now", "next"]);
    voice.currentTime = to + 0.01;
    paint();
    expect(parts[0]?.dataset["at"]).toBe("said");
    fireEvent.click(parts[0]?.parentElement ?? document.body);
    expect(played.at(-1)?.src).toMatch(/#t=[\d.]+,[\d.]+$/);
    expect(screen.getByText(text).className).toBe("sr-only");
  });
  it("son coupé : le texte défile, rien ne se joue", () => {
    localStorage.setItem("oe.sound", "off");
    say("m1-ask", "baker");
    expect(heardOf("m1-ask")).toBeGreaterThanOrEqual(0);
    expect(heardOf("autre")).toBeNull();
    repeat("m1-ask", [0, 1]);
    expect(played).toHaveLength(0);
  });
});

describe("écouter la consigne", () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  it("le compte ne fait pas partie de l'enregistrement", () => {
    expect(goalParts("Récolte des épis de blé : 2 sur 5")).toEqual(["Récolte des épis de blé", " : 2 sur 5"]);
    expect(goalFile("Récolte des épis de blé : 2 sur 5")).toBe("but-recolte-des-epis-de-ble");
    expect(goals().every(({ file }) => /^(?:but|outil)-[a-z0-9-]+$/.test(file))).toBe(true);
    expect(goals().some(({ text }) => /à le |à les /.test(text))).toBe(false);
  });
  it("sans enregistrement, la voix française de l'appareil lit le texte", () => {
    const spoken: { text: string; voice: unknown }[] = [], here = { lang: "fr-FR", localService: true };
    readAloud("Une consigne jamais enregistrée");
    vi.stubGlobal("SpeechSynthesisUtterance", class { voice: unknown = null; lang = ""; rate = 1; constructor(public text: string) {} });
    vi.stubGlobal("speechSynthesis", { cancel: vi.fn(), getVoices: () => [{ lang: "en-US", localService: true }, { lang: "fr-FR", localService: false }, here], speak: (u: { text: string; voice: unknown }) => spoken.push(u) });
    readAloud("Une consigne jamais enregistrée");
    expect(spoken).toMatchObject([{ text: "Une consigne jamais enregistrée", voice: here }]);
  });
});
