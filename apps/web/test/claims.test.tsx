import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import confetti from "canvas-confetti";
import { api } from "../src/data/api";
import type { Claim } from "../src/data/types";
import { approvedText, ClaimsCard, claimsOf } from "../src/pages/Claims";
import { KidPanel } from "../src/pages/KidPanel";
import { KidsTab } from "../src/pages/KidsTab";
import { child, event, makeCtx } from "./parent-fixtures";

vi.mock("canvas-confetti", () => ({ default: vi.fn() }));
vi.mock("../src/data/api", async () => {
  const { apiMock } = await import("./parent-fixtures");
  return { api: apiMock(), ApiError: Error, assetUrl: (p: string | null) => (p ? `http://api${p}` : null) };
});

const claim = (id: string, over: Partial<Claim> = {}): Claim => ({
  id, childId: "c1", behaviorId: `b-${id}`, title: `Mission ${id}`, emoji: "i:bh-hands", points: 1, status: "pending", createdAt: 0, late: false, ...over,
});
const done = (c: Claim, delta: number) => ({ claim: { ...c, status: "approved" as const }, delta, late: c.late, child: child() });

const m = vi.mocked(api);
beforeEach(() => {
  vi.clearAllMocks();
  m.child.mockResolvedValue({ child: child(), events: [event()] });
});
afterEach(cleanup);

describe("claimsOf / approvedText", () => {
  it("ne garde que les missions de l'enfant", () => {
    const list = [claim("a"), claim("b", { childId: "c2" })];
    expect(claimsOf(list, "c1").map((c) => c.id)).toEqual(["a"]);
    expect(claimsOf(list, "c9")).toEqual([]);
  });
  it("annonce les points rendus, ou le plein déjà fait", () => {
    expect(approvedText(["Mettre la table"], 1, "Léo")).toBe("Mission validée : Mettre la table · +1 pour Léo");
    expect(approvedText(["A", "B"], 3, "Mia")).toBe("2 missions validées · +3 pour Mia");
    expect(approvedText(["A"], 0, "Léo")).toBe("Mission validée : A · Léo a déjà tous ses points, bravo !");
  });
});

describe("<ClaimsCard>", () => {
  it("ne montre rien quand l'enfant n'a rien coché", () => {
    const { container } = render(<ClaimsCard ctx={makeCtx({ claims: [claim("x", { childId: "c2" })] })} child={child()} />);
    expect(container.innerHTML).toBe("");
  });

  it("valide une mission : points, confettis et rechargement", async () => {
    const a = claim("a", { title: "Mettre la table", points: 2 });
    const ctx = makeCtx({ claims: [a] });
    const onDone = vi.fn().mockResolvedValue(undefined);
    m.approveClaim.mockResolvedValue(done(a, 2));
    render(<ClaimsCard ctx={ctx} child={child()} onDone={onDone} />);
    const card = within(screen.getByRole("region", { name: "À valider ensemble" }));
    expect(card.getByText(/Léo a coché ces missions sur sa tablette/)).toBeTruthy();
    expect(card.getByText("+2")).toBeTruthy();
    expect(card.queryByRole("button", { name: /Tout valider/ })).toBeNull();
    expect(card.queryByRole("note")).toBeNull();
    fireEvent.click(card.getByRole("button", { name: "Valider : Mettre la table" }));
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Mission validée : Mettre la table · +2 pour Léo"));
    expect(m.approveClaim).toHaveBeenCalledWith("a");
    expect(ctx.reload).toHaveBeenCalled();
    expect(onDone).toHaveBeenCalled();
    expect(confetti).toHaveBeenCalled();
  });

  it("valide tout d'un coup et additionne les points", async () => {
    const a = claim("a");
    const b = claim("b", { points: 3 });
    const ctx = makeCtx({ claims: [a, b] });
    m.approveClaim.mockResolvedValueOnce(done(a, 1)).mockResolvedValueOnce(done(b, 0));
    render(<ClaimsCard ctx={ctx} child={child()} />);
    fireEvent.click(screen.getByRole("button", { name: "Tout valider (2)" }));
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("2 missions validées · +1 pour Léo"));
    expect(m.approveClaim.mock.calls.map((c) => c[0])).toEqual(["a", "b"]);
  });

  it("prévient quand le bilan est déjà passé : les points iront dans la cagnotte", () => {
    render(<ClaimsCard ctx={makeCtx({ claims: [claim("a"), claim("b", { late: true })] })} child={child()} />);
    expect(screen.getByRole("note").textContent).toBe("Le bilan est déjà passé : les points validés maintenant vont droit dans la cagnotte.");
  });

  it("refuse sans confettis", async () => {
    const a = claim("a", { title: "Ranger" });
    const ctx = makeCtx({ claims: [a] });
    m.refuseClaim.mockResolvedValue({ claim: { ...a, status: "refused" } });
    render(<ClaimsCard ctx={ctx} child={child()} />);
    fireEvent.click(screen.getByRole("button", { name: "Pas cette fois : Ranger" }));
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Pas cette fois : Ranger"));
    expect(m.refuseClaim).toHaveBeenCalledWith("a");
    expect(confetti).not.toHaveBeenCalled();
  });

  it("en cas d'échec : prévient, recharge quand même et rend les boutons", async () => {
    const ctx = makeCtx({ claims: [claim("a")] });
    vi.mocked(ctx.reload).mockRejectedValueOnce(new Error("réseau"));
    m.approveClaim.mockRejectedValue(new Error("déjà traitée"));
    render(<ClaimsCard ctx={ctx} child={child()} />);
    const button = screen.getByRole("button", { name: "Valider : Mission a" }) as HTMLButtonElement;
    fireEvent.click(button);
    await waitFor(() => expect(ctx.fail).toHaveBeenCalled());
    await waitFor(() => expect(button.disabled).toBe(false));
    expect(ctx.reload).toHaveBeenCalled();
    expect(ctx.toast).not.toHaveBeenCalled();
    expect(confetti).not.toHaveBeenCalled();
  });
});

describe("missions cochées dans le tableau de bord", () => {
  it("la fiche de l'enfant ouvre sur ce qu'il a coché et recharge son journal après validation", async () => {
    const a = claim("a", { title: "Mettre la table" });
    const ctx = makeCtx({ claims: [a] });
    m.approveClaim.mockResolvedValue(done(a, 1));
    render(<KidPanel ctx={ctx} child={child()} onBack={() => undefined} />);
    await waitFor(() => expect(m.child).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole("button", { name: "Valider : Mettre la table" }));
    await waitFor(() => expect(m.child).toHaveBeenCalledTimes(2));
  });

  it("la carte de l'enfant dit combien de missions attendent", () => {
    const { unmount } = render(<KidsTab ctx={makeCtx({ claims: [claim("a"), claim("b")] })} />);
    expect(screen.getByText("2 missions à valider")).toBeTruthy();
    unmount();
    render(<KidsTab ctx={makeCtx({ claims: [claim("a")] })} />);
    expect(screen.getByText("1 mission à valider")).toBeTruthy();
    cleanup();
    render(<KidsTab ctx={makeCtx()} />);
    expect(screen.queryByText(/à valider/)).toBeNull();
  });
});
