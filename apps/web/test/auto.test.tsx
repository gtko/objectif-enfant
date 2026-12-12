import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { api } from "../src/data/api";
import type { Claim, Mission } from "../src/data/types";
import { ClaimsCard } from "../src/pages/Claims";
import { KidsTab } from "../src/pages/KidsTab";
import { Missions, missionState } from "../src/pages/KidMissions";
import { MethodSection } from "../src/pages/Method";
import { autoClaimsHelp, claimsPillText, claimsWords, dailyHelp, missionsHint, settleWhen, tickedText, waitingLabel } from "../src/ui/auto";
import { child, dailyFamily, event, family, makeCtx } from "./parent-fixtures";

vi.mock("../src/data/api", async () => {
  const { apiMock } = await import("./parent-fixtures");
  return { api: apiMock(), ApiError: Error, assetUrl: (p: string | null) => (p ? `http://api${p}` : null) };
});
vi.mock("canvas-confetti", () => ({ default: vi.fn() }));

const m = vi.mocked(api);
beforeEach(() => {
  vi.clearAllMocks();
  m.child.mockResolvedValue({ child: child(), events: [event()] });
});
afterEach(cleanup);

const autoFamily = { ...dailyFamily, settleHour: 1, autoClaims: true };
const claim = (id: string, over: Partial<Claim> = {}): Claim => ({ id, childId: "c1", behaviorId: `b-${id}`, title: `Mission ${id}`, emoji: "i:bh-hands", points: 1, status: "pending", createdAt: 1, late: false, ...over });
const mission = (id: string, status: Mission["status"] = null): Mission => ({ id, title: `Mission ${id}`, emoji: "i:bh-hands", points: 1, claimId: status ? `claim-${id}` : null, status });

describe("mots du crédit automatique", () => {
  it("dit « soir » ou « nuit » selon l'heure de la validation", () => {
    expect(settleWhen(21)).toBe("chaque soir à 21 h");
    expect(settleWhen(6)).toBe("chaque soir à 6 h");
    expect(settleWhen(1)).toBe("chaque nuit à 1 h");
    expect(settleWhen(0)).toBe("chaque nuit à 0 h");
  });
  it("explique que les points sont versés tout seuls, et que la nuit ferme la journée de la veille", () => {
    expect(dailyHelp(21, "points restants")).toBe("Chaque soir à 21 h, les points restants vont dans la cagnotte tout seuls, sans rien valider. Tu peux aussi valider la journée plus tôt depuis l'onglet Enfants.");
    expect(dailyHelp(1, "points gagnés")).toBe("Chaque nuit à 1 h, les points gagnés vont dans la cagnotte tout seuls, sans rien valider. C'est la journée de la veille qui se ferme : toute la soirée compte. Tu peux aussi valider la journée plus tôt depuis l'onglet Enfants.");
  });
  it("adapte les mots des missions cochées", () => {
    expect([missionsHint(false), missionsHint(true)]).toEqual(["Coche ce que tu as fait : papa ou maman valide avec toi ce soir.", "Coche ce que tu as fait : tes points seront comptés au bilan."]);
    expect([tickedText(false), tickedText(true)]).toEqual(["C'est noté ! Papa ou maman valide avec toi ce soir.", "C'est noté ! Tes points seront comptés au bilan."]);
    expect([waitingLabel(false), waitingLabel(true)]).toEqual(["En attente de papa ou maman", "Coché ! Compté au bilan"]);
    expect(claimsWords("Léo", false)).toEqual({ title: "À valider ensemble", intro: "Léo a coché ces missions sur sa tablette. Validez-les ensemble : c'est le moment des bravos !" });
    expect(claimsWords("Léo", true)).toEqual({ title: "Missions cochées", intro: "Léo a coché ces missions sur sa tablette. Elles seront comptées toutes seules au bilan : refuse seulement celles qui n'ont pas été faites." });
    expect([claimsPillText(1, false), claimsPillText(2, false), claimsPillText(1, true), claimsPillText(2, true)]).toEqual(["1 mission à valider", "2 missions à valider", "1 mission cochée", "2 missions cochées"]);
    expect(autoClaimsHelp(false)).toBe("Ce que l'enfant coche sur sa tablette attend qu'un parent le valide avec lui.");
    expect(autoClaimsHelp(true)).toBe("Au bilan, ce que l'enfant a coché sur sa tablette et que tu n'as pas refusé est compté tout seul, sans dépasser le maximum.");
  });
});

describe("tablette : missions comptées toutes seules", () => {
  it("la tuile cochée annonce le bilan, pas l'attente d'un parent", () => {
    expect(missionState({ status: "pending", points: 1 }, true)).toEqual({ tone: "wait", label: "Coché ! Compté au bilan" });
    expect(missionState({ status: "pending", points: 1 })).toEqual({ tone: "wait", label: "En attente de papa ou maman" });
    expect(missionState({ status: null, points: 2 }, true).label).toBe("Je l'ai fait ! (+2 points)");
    render(<Missions missions={[mission("a"), mission("b", "pending")]} paused={false} auto onClaim={vi.fn()} onCancel={vi.fn()} />);
    const box = within(screen.getByRole("region", { name: "Mes missions" }));
    expect(box.getByText("Coche ce que tu as fait : tes points seront comptés au bilan.")).toBeTruthy();
    expect(box.getByRole("button", { name: /Mission b/ }).textContent).toContain("Coché ! Compté au bilan");
    cleanup();
    render(<Missions missions={[mission("b", "pending")]} paused={false} onClaim={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByText("Coche ce que tu as fait : papa ou maman valide avec toi ce soir.")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Mission b/ }).textContent).toContain("En attente de papa ou maman");
  });
});

describe("parents : missions comptées toutes seules", () => {
  it("la carte de la fiche dit qu'il n'y a rien à valider, et laisse refuser", async () => {
    const ctx = makeCtx({ family: autoFamily, claims: [claim("a"), claim("b")] });
    m.refuseClaim.mockResolvedValue({ claim: claim("a", { status: "refused" }) });
    render(<ClaimsCard ctx={ctx} child={child()} />);
    const card = within(screen.getByRole("region", { name: "Missions cochées" }));
    expect(card.getByRole("heading", { name: "Missions cochées" })).toBeTruthy();
    expect(card.getByText(/Elles seront comptées toutes seules au bilan/)).toBeTruthy();
    expect(screen.queryByRole("region", { name: "À valider ensemble" })).toBeNull();
    fireEvent.click(card.getByRole("button", { name: "Pas cette fois : Mission a" }));
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Pas cette fois : Mission a"));
    expect(m.refuseClaim).toHaveBeenCalledWith("a");
  });
  it("sans le réglage, la carte reste « À valider ensemble »", () => {
    render(<ClaimsCard ctx={makeCtx({ claims: [claim("a")] })} child={child()} />);
    expect(screen.getByRole("region", { name: "À valider ensemble" })).toBeTruthy();
    expect(screen.getByText(/Validez-les ensemble/)).toBeTruthy();
  });
  it("la carte de l'enfant annonce des missions cochées, pas des missions à valider", () => {
    render(<KidsTab ctx={makeCtx({ family: autoFamily, claims: [claim("a"), claim("b")] })} />);
    expect(screen.getByText("2 missions cochées")).toBeTruthy();
    cleanup();
    render(<KidsTab ctx={makeCtx({ claims: [claim("a"), claim("b")] })} />);
    expect(screen.getByText("2 missions à valider")).toBeTruthy();
  });
});

describe("<MethodSection> : missions cochées", () => {
  it("propose de les compter toutes seules au bilan", () => {
    const setForm = vi.fn();
    render(<MethodSection preview={family} setForm={setForm} />);
    const select = screen.getByLabelText(/Missions cochées par l'enfant/) as HTMLSelectElement;
    expect([select.value, [...select.options].map((o) => o.textContent)]).toEqual(["parent", ["Un parent les valide avec lui", "Comptées toutes seules au bilan"]]);
    expect(screen.getByText("Ce que l'enfant coche sur sa tablette attend qu'un parent le valide avec lui.")).toBeTruthy();
    fireEvent.change(select, { target: { value: "auto" } });
    expect(setForm).toHaveBeenCalledWith({ autoClaims: true });
    fireEvent.change(select, { target: { value: "parent" } });
    expect(setForm).toHaveBeenLastCalledWith({ autoClaims: false });
    cleanup();
    render(<MethodSection preview={autoFamily} setForm={setForm} />);
    expect((screen.getByLabelText(/Missions cochées par l'enfant/) as HTMLSelectElement).value).toBe("auto");
    expect(screen.getByText(/est compté tout seul, sans dépasser le maximum/)).toBeTruthy();
  });
});
