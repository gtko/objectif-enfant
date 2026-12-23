import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CampPanel } from "../src/ui/street/CampPanel";
import { resetStreet, streetNow, tell } from "../src/ui/street/link";
import { FIRST_LOOK } from "../src/ui/street/kid/look";
import { FRESH, type Save } from "../src/ui/street/quest";
import { keepSave } from "../src/ui/street/save";
import { ROOM } from "../src/ui/street/recolte/bag";
import { resourceOf } from "../src/ui/street/recolte/catalogue";
import { campIn, CHEST, FIND_MS, findsAt, help, JOBS, leaveCamp, NEW_CAMP, openChest, PEP, PEP_MS, pepAt, TAPS } from "../src/ui/street/tale/camp";
import { Welcome } from "../src/ui/street/Welcome";

vi.mock("../src/ui/street/voice", () => ({ say: vi.fn(), hush: vi.fn(), speaking: () => false, sfx: vi.fn() }));
const T = 1_800_000_000_000, HOUR = 3_600_000, away = (more: Partial<Save> = {}): Save => leaveCamp({ ...FRESH, tale: 9, ...more }, T);

describe("règles du camp", () => {
  it("le coffre se remplit avec le temps, puis s'arrête", () => {
    const { camp } = away();
    expect([findsAt(camp, T), findsAt(camp, T + FIND_MS), findsAt(camp, T + 2 * HOUR), findsAt(camp, T + 90 * HOUR)]).toEqual([0, 1, 6, CHEST]);
    expect(findsAt(NEW_CAMP, T)).toBe(0);
    expect(findsAt(camp, T - HOUR)).toBe(0);
  });
  it("dix coups de main font une trouvaille ; l'énergie s'épuise puis revient", () => {
    let { camp } = away();
    for (let i = 0; i < 99; i++) camp = help(camp, T);
    expect([camp.taps, pepAt(camp, T), findsAt(camp, T)]).toEqual([PEP, 0, PEP / TAPS]);
    expect(help(camp, T)).toBe(camp);
    expect(pepAt(camp, T + 5 * PEP_MS)).toBe(5);
    expect(pepAt(help(camp, T + 5.5 * PEP_MS), T + 6 * PEP_MS)).toBe(5);
    expect(pepAt(camp, T + 9 * HOUR)).toBe(PEP);
  });
  it("chaque travail rapporte, à la force du héros, et le temps repart à zéro", () => {
    for (const job of JOBS) {
      const save = away({ camp: { ...NEW_CAMP, job } }), { save: next, prizes, coins } = openChest(save, T + 8 * HOUR);
      expect(prizes.length, job).toBeGreaterThan(0);
      expect(next.xp).toBeGreaterThan(0);
      expect(coins > 0).toBe(job === "chasse");
      expect(findsAt(next.camp, T + 8 * HOUR)).toBe(0);
      expect(openChest(save, T + 8 * HOUR).save).toEqual(next);
      if (job === "recolte") for (const { id } of prizes) expect(resourceOf(id)?.level, id).toBeLessThanOrEqual(3);
    }
  });
  it("sac plein : rien ne déborde", () => {
    const { save, prizes } = openChest(away({ bag: { bois: ROOM } }), T + HOUR);
    expect([save.bag, prizes]).toEqual([{ bois: ROOM }, []]);
  });
  it("un camp abîmé repart à neuf", () => {
    expect([campIn(undefined), campIn(null), campIn({ job: "dormir" }), campIn({ taps: -1 })]).toEqual([NEW_CAMP, NEW_CAMP, NEW_CAMP, NEW_CAMP]);
    expect(campIn({ job: "peche", since: 5 })).toMatchObject({ job: "peche", since: 5 });
  });
});

describe("le camp à l'écran", () => {
  beforeEach(() => { vi.useFakeTimers({ now: T + HOUR }); localStorage.clear(); resetStreet(); });
  afterEach(() => { cleanup(); vi.useRealTimers(); });
  const Live = () => <CampPanel save={streetNow().save} onClose={() => undefined} />;
  it("on ouvre le coffre, on change de travail, on aide", () => {
    tell({ save: away() });
    const { rerender } = render(<Live />);
    fireEvent.click(screen.getByRole("button", { name: "Ouvrir le coffre (3)" }));
    expect(screen.getByRole("list", { name: "Dans le coffre" }).children.length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Au travail !" }));
    fireEvent.click(screen.getByRole("radio", { name: "Chasser" }));
    fireEvent.click(screen.getByRole("button", { name: /Tapote/ }));
    rerender(<Live />);
    expect(streetNow().save.camp).toMatchObject({ job: "chasse", taps: 1 });
    expect(screen.getByRole("button", { name: "Il chasse…" }).hasAttribute("disabled")).toBe(true);
    act(() => { vi.advanceTimersByTime(9 * HOUR); });
    expect(screen.getByText("Le coffre est plein !")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: `Ouvrir le coffre (${CHEST})` }));
    expect(screen.getByText("Écus")).toBeTruthy();
  });
  it("à l'accueil, le camp s'ouvre sans attendre la 3D ; en jouant, les trouvailles vont dans le sac", () => {
    const save = away({ look: FIRST_LOOK });
    keepSave(save);
    tell({ save });
    const { rerender } = render(<Welcome part={0.2} ready={false} save={save} />);
    fireEvent.click(screen.getByRole("button", { name: "Le camp : 3 trouvailles" }));
    fireEvent.click(screen.getByRole("button", { name: "Fermer" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    rerender(<Welcome part={1} ready save={save} />);
    fireEvent.click(screen.getByRole("button", { name: "Continuer" }));
    expect(streetNow()).toMatchObject({ playing: true, shout: "Ton héros a rapporté 3 trouvailles !" });
    expect(Object.keys(streetNow().save.bag).length).toBeGreaterThan(0);
  });
  it("sac plein, on le dit ; une nouvelle partie n'a pas encore de camp", () => {
    tell({ save: away({ bag: { bois: ROOM } }) });
    render(<Live />);
    fireEvent.click(screen.getByRole("button", { name: /Ouvrir le coffre/ }));
    expect(screen.getByText(/Ton sac est plein/)).toBeTruthy();
    cleanup();
    keepSave({ ...FRESH, look: FIRST_LOOK });
    render(<Welcome part={1} ready save={FRESH} />);
    expect(screen.queryByRole("button", { name: /Le camp/ })).toBeNull();
  });
});
