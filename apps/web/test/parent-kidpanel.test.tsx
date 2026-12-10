import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { api } from "../src/data/api";
import { KidPanel } from "../src/pages/KidPanel";
import { Timeline } from "../src/pages/Timeline";
import { ART_SRC } from "../src/ui/art";
import { child, event, makeCtx, dailyFamily } from "./parent-fixtures";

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

function panel(over = {}) {
  const ctx = makeCtx();
  const onBack = vi.fn();
  render(<KidPanel ctx={ctx} child={child(over)} onBack={onBack} />);
  return { ctx, onBack };
}

describe("<KidPanel>", () => {
  it("affiche l'en-tête, les tuiles illustrées et l'historique", async () => {
    panel();
    expect(screen.getByRole("heading", { level: 1, name: "Léo" })).toBeTruthy();
    expect(screen.getByText(/Cagnotte : 160 pts/)).toBeTruthy();
    expect(screen.getByRole("img", { name: "42 sur 50" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Règle pas respectée" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Bonne action" })).toBeTruthy();
    const rules = document.querySelectorAll("button.tap.rule");
    expect([...rules].map((b) => b.textContent)).toEqual(["Chambre pas rangée−1", "Cris−2"]);
    expect(rules[0]?.querySelector(`img[src="${ART_SRC["bh-broom"]}"]`)).toBeTruthy();
    expect(document.querySelectorAll("button.tap.bonus")).toHaveLength(1);
    expect(await screen.findByText("A crié sur sa sœur")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Connecter sa tablette/ })).toBeTruthy();
  });

  it("retire un point via une règle, avec un toast lisible et annulable", async () => {
    const { ctx } = panel();
    m.tap.mockResolvedValue({ event: event({ id: "n1", delta: -1 }) });
    m.undo.mockResolvedValue({ child: child() });
    fireEvent.click(screen.getByRole("button", { name: /Chambre pas rangée/ }));
    await waitFor(() => expect(ctx.toast).toHaveBeenCalled());
    expect(m.tap).toHaveBeenCalledWith("c1", { behaviorId: "b1" });
    const [text, action] = vi.mocked(ctx.toast).mock.calls[0] ?? [];
    expect(text).toBe("Chambre pas rangée · -1 pour Léo");
    expect(text).not.toContain("i:");
    action?.run();
    await waitFor(() => expect(m.undo).toHaveBeenCalledWith("n1"));
  });

  it("utilise le libellé de l'illustration si la règle n'a pas de titre, et signale un échec", async () => {
    const ctx = makeCtx({ behaviors: [{ id: "x", kind: "bonus", title: "", emoji: "i:bh-hands", points: 2, active: true, sort: 1 }] });
    render(<KidPanel ctx={ctx} child={child()} onBack={() => undefined} />);
    m.tap.mockResolvedValueOnce({ event: event({ delta: 2 }) }).mockRejectedValueOnce(new Error("non"));
    const tile = document.querySelector("button.tap.bonus") as HTMLButtonElement;
    fireEvent.click(tile);
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Aide · +2 pour Léo", expect.anything()));
    await waitFor(() => expect(tile.disabled).toBe(false));
    fireEvent.click(tile);
    await waitFor(() => expect(ctx.fail).toHaveBeenCalled());
    expect(screen.getByText(/Rien à afficher/)).toBeTruthy();
  });

  it("parle de la journée quand les points se gagnent chaque jour", () => {
    const kid = child({ week: { id: "w1", startAt: 0, endAt: Date.now() + 3_600_000, max: 10, score: 10 } });
    render(<KidPanel ctx={makeCtx({ family: dailyFamily })} child={kid} onBack={() => undefined} />);
    expect(screen.getByText("Plafond de 10 points atteint aujourd'hui")).toBeTruthy();
    expect(screen.getByText(/^Bilan de la journée dans /)).toBeTruthy();
    expect(screen.getByText("aujourd'hui")).toBeTruthy();
  });

  it("bloque aux bornes et montre le plafond atteint", () => {
    panel({ week: { id: "w1", startAt: 0, endAt: Date.now() + 1000, max: 50, score: 50 } });
    expect(screen.getByText("Plafond de 50 points atteint cette semaine")).toBeTruthy();
    expect((document.querySelector("button.tap.bonus") as HTMLButtonElement).disabled).toBe(true);
    cleanup();
    panel({ week: { id: "w1", startAt: 0, endAt: Date.now() + 1000, max: 50, score: 0 } });
    expect((document.querySelector("button.tap.rule") as HTMLButtonElement).disabled).toBe(true);
  });

  it("annule depuis l'historique et gère l'échec", async () => {
    const { ctx } = panel();
    m.undo.mockResolvedValueOnce({ child: child() }).mockRejectedValueOnce(new Error("non"));
    fireEvent.click(await screen.findByRole("button", { name: "Annuler : A crié sur sa sœur" }));
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Annulé : A crié sur sa sœur"));
    fireEvent.click(screen.getByRole("button", { name: "Annuler : A crié sur sa sœur" }));
    await waitFor(() => expect(ctx.fail).toHaveBeenCalled());
  });

  it("revient à la liste", () => {
    const { onBack } = panel({ week: null });
    fireEvent.click(screen.getByRole("button", { name: /Tous les enfants/ }));
    expect(onBack).toHaveBeenCalled();
    expect(screen.queryByRole("img", { name: /sur 50/ })).toBeNull();
  });

  it("ouvre l'appairage de la tablette avec le code", async () => {
    m.pairingCode.mockResolvedValue({ code: "123456", expiresAt: Date.now() + 600_000 });
    panel();
    fireEvent.click(screen.getByRole("button", { name: /Connecter sa tablette/ }));
    await waitFor(() => expect(document.querySelector(".big-number")?.textContent).toBe("123456"));
    fireEvent.click(screen.getByRole("button", { name: "Fermer" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("ajoute « autre chose » et corrige la cagnotte", async () => {
    const { ctx } = panel();
    m.tap.mockResolvedValue({ event: event() });
    m.adjust.mockResolvedValue({ child: child() });
    fireEvent.click(screen.getByRole("button", { name: /Autre chose/ }));
    const dlg = screen.getByRole("dialog");
    fireEvent.click(within(dlg).getByRole("button", { name: "Ajouter" }));
    fireEvent.change(within(dlg).getByLabelText("Pourquoi ?"), { target: { value: "Mensonge" } });
    fireEvent.change(within(dlg).getByLabelText("Points"), { target: { value: "3" } });
    fireEvent.click(within(dlg).getByRole("button", { name: "Valider" }));
    await waitFor(() => expect(m.tap).toHaveBeenCalledWith("c1", { kind: "bonus", points: 3, label: "Mensonge", emoji: "🌟" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: /Corriger la cagnotte/ }));
    fireEvent.change(screen.getByLabelText(/Ajouter \(ou retirer/), { target: { value: "10" } });
    fireEvent.click(screen.getByRole("button", { name: "Nouveau solde : 170 pts" }));
    await waitFor(() => expect(m.adjust).toHaveBeenCalledWith("c1", 10, undefined));
    expect(ctx.reload).toHaveBeenCalled();
  });

  it("modifie et retire l'enfant", async () => {
    const { ctx, onBack } = panel();
    m.updateChild.mockResolvedValue({ child: child() });
    m.removeChild.mockResolvedValue({ ok: true });
    Object.assign(window, { confirm: vi.fn(() => true) });
    fireEvent.click(screen.getByRole("button", { name: /Modifier/ }));
    fireEvent.change(screen.getByLabelText("Prénom"), { target: { value: "Léon" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(m.updateChild).toHaveBeenCalledWith("c1", expect.objectContaining({ name: "Léon" })));
    fireEvent.click(screen.getByRole("button", { name: /Modifier/ }));
    fireEvent.click(screen.getByRole("button", { name: "Retirer cet enfant" }));
    await waitFor(() => expect(onBack).toHaveBeenCalled());
    expect(m.removeChild).toHaveBeenCalledWith("c1");
    expect(ctx.reload).toHaveBeenCalled();
  });
});

describe("<Timeline>", () => {
  it("montre un état vide illustré", () => {
    const { container } = render(<Timeline events={[]} openWeekId={null} />);
    expect(screen.getByRole("heading", { name: "Rien pour l'instant" })).toBeTruthy();
    expect(container.querySelector(`img[src="${ART_SRC["mascot-sleep"]}"]`)).toBeTruthy();
  });

  it("colore les points et n'autorise l'annulation que pour la semaine ouverte", () => {
    const onUndo = vi.fn();
    const events = [
      event({ id: "a", delta: 2, kind: "bonus", label: "Bravo", note: "à table" }),
      event({ id: "b", label: "Ancien", weekId: "w0" }),
      event({ id: "c", label: "Défait", undone: true }),
      event({ id: "d", kind: "settlement", delta: 40, label: "Bilan", emoji: "🪙" }),
    ];
    const { container } = render(<Timeline events={events} onUndo={onUndo} openWeekId="w1" />);
    expect(screen.getByText("+2").className).toBe("d plus");
    expect(screen.getAllByText("-1")[0]?.className).toBe("d minus");
    expect(screen.getByText(/à table/)).toBeTruthy();
    expect(container.querySelector(".tl-item.undone")).toBeTruthy();
    expect(container.querySelector(`img[src="${ART_SRC["coin"]}"]`)).toBeTruthy();
    const buttons = screen.getAllByRole("button", { name: /^Annuler/ });
    expect(buttons).toHaveLength(1);
    fireEvent.click(buttons[0] as HTMLElement);
    expect(onUndo).toHaveBeenCalledWith(events[0]);
  });
});
