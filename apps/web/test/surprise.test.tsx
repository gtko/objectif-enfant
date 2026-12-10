import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import confetti from "canvas-confetti";
import { api } from "../src/data/api";
import { KidPanel } from "../src/pages/KidPanel";
import { SURPRISE_POINTS, SurpriseModal, surpriseText } from "../src/pages/Surprise";
import { gainText, SURPRISE_ART } from "../src/ui/format";
import { child, dailyFamily, event, makeCtx } from "./parent-fixtures";

vi.mock("canvas-confetti", () => ({ default: vi.fn() }));
vi.mock("../src/data/api", async () => {
  const { apiMock } = await import("./parent-fixtures");
  return { api: apiMock(), ApiError: Error, assetUrl: (p: string | null) => (p ? `http://api${p}` : null) };
});

const m = vi.mocked(api);
beforeEach(() => {
  vi.clearAllMocks();
  m.child.mockResolvedValue({ child: child(), events: [event()] });
});
afterEach(cleanup);

describe("surpriseText", () => {
  it("accorde le mot point", () => {
    expect(surpriseText("Léo", 1)).toBe("Coup de cœur : +1 point dans la cagnotte de Léo");
    expect(surpriseText("Mia", 5)).toBe("Coup de cœur : +5 points dans la cagnotte de Mia");
  });
});

describe("gainText", () => {
  const heart = { emoji: SURPRISE_ART, label: "Coup de cœur : a mis la table", delta: 2, undone: false };
  it("annonce le coup de cœur quand il explique la hausse", () => {
    expect(gainText(2, [heart])).toBe("Coup de cœur : a mis la table ! +2 points surprise dans ta cagnotte");
    expect(gainText(1, [{ ...heart, label: "Coup de cœur", delta: 1 }])).toBe("Coup de cœur ! +1 point surprise dans ta cagnotte");
    expect(gainText(2, [{ ...heart, undone: true, delta: 9 }, heart])).toContain("a mis la table");
  });
  it("reste générique pour un bilan, un autre montant ou un journal vide", () => {
    expect(gainText(10, [{ emoji: "i:mascot-cheer", label: "Bilan", delta: 10, undone: false }])).toBe("+10 points dans ta cagnotte !");
    expect(gainText(12, [heart])).toBe("+12 points dans ta cagnotte !");
    expect(gainText(4, [])).toBe("+4 points dans ta cagnotte !");
  });
});

describe("<SurpriseModal>", () => {
  it("offre le montant choisi avec la raison, fête et ferme", async () => {
    const ctx = makeCtx({ family: dailyFamily });
    const onClose = vi.fn();
    const onDone = vi.fn().mockResolvedValue(undefined);
    m.surprise.mockResolvedValue({ event: event(), child: child() });
    render(<SurpriseModal ctx={ctx} child={child()} onClose={onClose} onDone={onDone} />);
    const dlg = within(screen.getByRole("dialog", { name: "Coup de cœur pour Léo" }));
    expect(dlg.getByText(/en plus des points de la journée/)).toBeTruthy();
    const amounts = within(dlg.getByRole("group", { name: "Nombre de points" })).getAllByRole("button");
    expect(amounts.map((b) => b.textContent)).toEqual(SURPRISE_POINTS.map((n) => `+${n}`));
    expect(dlg.getByRole("button", { name: "+2" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(dlg.getByRole("button", { name: "+5" }));
    expect(dlg.getByRole("button", { name: "+2" }).getAttribute("aria-pressed")).toBe("false");
    fireEvent.change(dlg.getByLabelText(/Pour quoi/), { target: { value: " a aidé sa sœur " } });
    fireEvent.click(dlg.getByRole("button", { name: "Offrir 5 points" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(m.surprise).toHaveBeenCalledWith("c1", 5, "a aidé sa sœur");
    expect(ctx.reload).toHaveBeenCalled();
    expect(onDone).toHaveBeenCalled();
    expect(confetti).toHaveBeenCalled();
    expect(ctx.toast).toHaveBeenCalledWith("Coup de cœur : +5 points dans la cagnotte de Léo");
  });

  it("envoie sans raison, et reste ouverte si l'envoi échoue", async () => {
    const ctx = makeCtx();
    const onClose = vi.fn();
    m.surprise.mockRejectedValueOnce(new Error("non")).mockResolvedValueOnce({ event: event(), child: child() });
    render(<SurpriseModal ctx={ctx} child={child()} onClose={onClose} onDone={() => Promise.resolve()} />);
    fireEvent.click(screen.getByRole("button", { name: "+1" }));
    const give = screen.getByRole("button", { name: "Offrir 1 point" }) as HTMLButtonElement;
    fireEvent.click(give);
    await waitFor(() => expect(ctx.fail).toHaveBeenCalled());
    expect(m.surprise).toHaveBeenCalledWith("c1", 1, undefined);
    expect(onClose).not.toHaveBeenCalled();
    expect(confetti).not.toHaveBeenCalled();
    await waitFor(() => expect(give.disabled).toBe(false));
    fireEvent.click(give);
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });
});

describe("<KidPanel> coup de cœur", () => {
  it("ouvre la fenêtre depuis la fiche, même quand la période est en pause", async () => {
    const ctx = makeCtx();
    const paused = { id: "w1", startAt: 0, endAt: Date.now() + 3_600_000, max: 0, score: 0, paused: true };
    render(<KidPanel ctx={ctx} child={child({ onDemand: true, week: paused })} onBack={() => undefined} />);
    fireEvent.click(screen.getByRole("button", { name: "Coup de cœur pour Léo" }));
    expect(screen.getByRole("dialog", { name: "Coup de cœur pour Léo" })).toBeTruthy();
    m.surprise.mockResolvedValue({ event: event(), child: child() });
    m.child.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Offrir 2 points" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(m.child).toHaveBeenCalledWith("c1");
  });
});
