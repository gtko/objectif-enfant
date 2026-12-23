import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { api } from "../src/data/api";
import { clearedText, digitsOnly, KidPanel } from "../src/pages/KidPanel";
import { Timeline } from "../src/pages/Timeline";
import { ART_SRC } from "../src/ui/art";
import { child, event, jokerEvent, makeCtx, dailyFamily, positiveFamily, positiveWeek } from "./parent-fixtures";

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

  it("donne à une bonne action le nombre de points choisi, ou ses points habituels", async () => {
    const { ctx } = panel();
    m.tap.mockResolvedValue({ event: event({ kind: "bonus", delta: 3 }) });
    const amounts = within(screen.getByRole("group", { name: "Points pour Aide à table" }));
    // +1 est déjà le montant de la grosse tuile
    expect(amounts.getAllByRole("button").map((b) => b.textContent)).toEqual(["+2", "+3", "+5"]);
    fireEvent.click(amounts.getByRole("button", { name: "Aide à table : +3 points" }));
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Aide à table · +3 pour Léo", expect.anything()));
    expect(m.tap).toHaveBeenCalledWith("c1", { behaviorId: "b3", points: 3 });
    const tile = document.querySelector("button.tap.bonus") as HTMLButtonElement;
    await waitFor(() => expect(tile.disabled).toBe(false));
    fireEvent.click(tile);
    await waitFor(() => expect(m.tap).toHaveBeenLastCalledWith("c1", { behaviorId: "b3" }));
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
    const kid = child({ week: { id: "w1", startAt: 0, endAt: Date.now() + 3_600_000, max: 10, score: 10, paused: false } });
    render(<KidPanel ctx={makeCtx({ family: dailyFamily })} child={kid} onBack={() => undefined} />);
    expect(screen.getByText("Plafond de 10 points atteint aujourd'hui")).toBeTruthy();
    expect(screen.getByText(/^Bilan de la journée dans /)).toBeTruthy();
    expect(screen.getByText("aujourd'hui")).toBeTruthy();
  });

  it("bloque aux bornes et montre le plafond atteint", () => {
    panel({ week: { id: "w1", startAt: 0, endAt: Date.now() + 1000, max: 50, score: 50, paused: false } });
    expect(screen.getByText("Plafond de 50 points atteint cette semaine")).toBeTruthy();
    expect((document.querySelector("button.tap.bonus") as HTMLButtonElement).disabled).toBe(true);
    cleanup();
    panel({ week: { id: "w1", startAt: 0, endAt: Date.now() + 1000, max: 50, score: 0, paused: false } });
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
    expect(screen.getByRole("button", { name: "Ajouter" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.change(screen.getByLabelText("Nombre de points"), { target: { value: "10" } });
    fireEvent.click(screen.getByRole("button", { name: "Nouveau solde : 170 pts" }));
    await waitFor(() => expect(m.adjust).toHaveBeenCalledWith("c1", 10, undefined));
    expect(ctx.reload).toHaveBeenCalled();
  });

  it("retire des points de la cagnotte sans avoir à taper de signe moins", async () => {
    const { ctx } = panel();
    m.adjust.mockResolvedValueOnce({ child: child() }).mockRejectedValueOnce(new Error("non"));
    const open = () => {
      fireEvent.click(screen.getByRole("button", { name: /Corriger la cagnotte/ }));
      return within(screen.getByRole("dialog", { name: "Corriger la cagnotte" }));
    };
    let dlg = open();
    const field = dlg.getByLabelText("Nombre de points") as HTMLInputElement;
    // champ texte à clavier numérique : il se vide, et un « - » tapé par habitude est ignoré au lieu de fausser le montant
    expect([field.type, field.inputMode, field.value]).toEqual(["text", "numeric", ""]);
    const submit = () => dlg.getByRole("button", { name: /^Nouveau solde/ }) as HTMLButtonElement;
    expect(submit().disabled).toBe(true);
    expect(dlg.queryByRole("button", { name: /Tout retirer/ })).toBeNull();
    fireEvent.click(dlg.getByRole("button", { name: "Retirer" }));
    fireEvent.change(field, { target: { value: "-50" } });
    expect(field.value).toBe("50");
    expect(submit().textContent).toBe("Nouveau solde : 110 pts");
    fireEvent.change(field, { target: { value: "161" } });
    expect(dlg.getByRole("alert").textContent).toBe("La cagnotte ne contient que 160 points");
    expect(submit().disabled).toBe(true);
    fireEvent.click(dlg.getByRole("button", { name: "Tout retirer (160 pts)" }));
    expect(dlg.queryByRole("alert")).toBeNull();
    expect(submit().textContent).toBe("Nouveau solde : 0 pts");
    fireEvent.change(dlg.getByLabelText("Motif"), { target: { value: "Versés par erreur" } });
    fireEvent.click(submit());
    await waitFor(() => expect(m.adjust).toHaveBeenCalledWith("c1", -160, "Versés par erreur"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    dlg = open();
    fireEvent.click(dlg.getByRole("button", { name: "Retirer" }));
    fireEvent.click(dlg.getByRole("button", { name: "Ajouter" }));
    expect(dlg.queryByRole("button", { name: /Tout retirer/ })).toBeNull();
    fireEvent.click(dlg.getByRole("button", { name: "Retirer" }));
    fireEvent.change(dlg.getByLabelText("Nombre de points"), { target: { value: "5" } });
    fireEvent.click(submit());
    await waitFor(() => expect(ctx.fail).toHaveBeenCalled());
  });

  it("ne garde que les chiffres d'un montant", () => {
    expect(digitsOnly("-50")).toBe("50");
    expect(digitsOnly("1 200,5 pts")).toBe("12005");
    expect(digitsOnly("12345678")).toBe("123456");
    expect(digitsOnly("")).toBe("");
  });

  it("nettoie l'historique, avec ou sans remise à zéro de la cagnotte", async () => {
    const { ctx } = panel();
    m.clearHistory.mockResolvedValueOnce({ removed: 3, child: child() }).mockResolvedValueOnce({ removed: 0, child: child({ wallet: 0 }) }).mockRejectedValueOnce(new Error("non"));
    const open = () => {
      fireEvent.click(screen.getByRole("button", { name: /Nettoyer l'historique/ }));
      return within(screen.getByRole("dialog", { name: "Nettoyer l'historique de Léo" }));
    };
    let dlg = open();
    expect(dlg.getByText(/Les points gagnés ou perdus cette semaine ne bougent pas/)).toBeTruthy();
    const box = dlg.getByLabelText("Remettre aussi la cagnotte à zéro (elle contient 160 pts)") as HTMLInputElement;
    expect(box.checked).toBe(false);
    m.child.mockClear();
    fireEvent.click(dlg.getByRole("button", { name: "Effacer l'historique" }));
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Historique nettoyé (3 lignes)"));
    expect(m.clearHistory).toHaveBeenCalledWith("c1", false);
    expect(m.child).toHaveBeenCalledWith("c1");
    expect(ctx.reload).toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
    dlg = open();
    fireEvent.click(dlg.getByLabelText(/Remettre aussi la cagnotte à zéro/));
    fireEvent.click(dlg.getByRole("button", { name: "Effacer l'historique et vider la cagnotte" }));
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Historique déjà propre, cagnotte remise à zéro"));
    expect(m.clearHistory).toHaveBeenLastCalledWith("c1", true);
    dlg = open();
    fireEvent.click(dlg.getByRole("button", { name: "Effacer l'historique" }));
    await waitFor(() => expect(ctx.fail).toHaveBeenCalled());
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("résume un nettoyage en une phrase", () => {
    expect(clearedText(0, false)).toBe("Historique déjà propre");
    expect(clearedText(1, false)).toBe("Historique nettoyé (1 ligne)");
    expect(clearedText(2, true)).toBe("Historique nettoyé (2 lignes), cagnotte remise à zéro");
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

describe("<KidPanel> en méthode positive", () => {
  const positivePanel = (left: number, score = 0) => {
    const ctx = makeCtx({ family: positiveFamily });
    render(<KidPanel ctx={ctx} child={child({ week: positiveWeek(left, score) })} onBack={vi.fn()} />);
    return ctx;
  };

  it("une règle oubliée coûte un joker, même à zéro point", async () => {
    m.child.mockResolvedValue({ child: child(), events: [jokerEvent()] });
    const ctx = positivePanel(3);
    expect(screen.getByRole("heading", { name: "Règle oubliée" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Règle pas respectée" })).toBeNull();
    expect(screen.getByText("Jokers : 3 / 3").className).toBe("pill p-jokers");
    const rules = [...document.querySelectorAll("button.tap.rule")] as HTMLButtonElement[];
    expect(rules.map((b) => [b.textContent, b.disabled])).toEqual([["Chambre pas rangée−1 joker", false], ["Cris−1 joker", false]]);
    expect(document.querySelector("button.tap.bonus")?.textContent).toBe("Aide à table+1");
    m.tap.mockResolvedValue({ event: jokerEvent({ id: "n1" }) });
    fireEvent.click(rules[1] as HTMLElement);
    await waitFor(() => expect(ctx.toast).toHaveBeenCalled());
    expect(vi.mocked(ctx.toast).mock.calls[0]?.[0]).toBe("Cris · un joker en moins pour Léo (il en reste 2)");
    expect((await screen.findByText("−1 joker", { selector: ".d" })).className).toBe("d joker");
  });

  it("signale qu'il n'y a plus de joker, et note seulement quand la famille n'en donne pas", () => {
    positivePanel(0, 4);
    expect(screen.getByText("Jokers : 0 / 3").className).toBe("pill p-jokers out");
    cleanup();
    const ctx = makeCtx({ family: { ...positiveFamily, jokers: 0 } });
    render(<KidPanel ctx={ctx} child={child({ week: { ...positiveWeek(), jokers: { total: 0, left: 0 } } })} onBack={vi.fn()} />);
    expect(screen.queryByText(/Jokers :/)).toBeNull();
    expect(document.querySelector("button.tap.rule")?.textContent).toBe("Chambre pas rangéenoté");
  });

  it("« Autre chose » note une règle oubliée sans demander de points", async () => {
    const ctx = positivePanel(2, 4);
    m.tap.mockResolvedValue({ event: jokerEvent() });
    fireEvent.click(screen.getByRole("button", { name: /Autre chose/ }));
    const dialog = within(screen.getByRole("dialog", { name: "Autre chose" }));
    expect(dialog.getByRole("button", { name: "Règle oubliée" })).toBeTruthy();
    expect(dialog.getByRole("note").textContent).toBe("Coûte un joker, aucun point n'est retiré.");
    expect(dialog.queryByLabelText("Points")).toBeNull();
    fireEvent.click(dialog.getByRole("button", { name: "Ajouter" }));
    expect(dialog.queryByRole("note")).toBeNull();
    fireEvent.change(dialog.getByLabelText("Points"), { target: { value: "3" } });
    fireEvent.click(dialog.getByRole("button", { name: "Règle oubliée" }));
    fireEvent.change(dialog.getByLabelText("Pourquoi ?"), { target: { value: "A menti" } });
    fireEvent.click(dialog.getByRole("button", { name: "Valider" }));
    await waitFor(() => expect(m.tap).toHaveBeenCalledWith("c1", { kind: "penalty", points: 1, label: "A menti", emoji: "😬" }));
    await waitFor(() => expect(ctx.reload).toHaveBeenCalled());
  });

  it("« Autre chose » sans joker dit que c'est seulement noté, et garde « Retirer » en classique", () => {
    const ctx = makeCtx({ family: { ...positiveFamily, jokers: 0 } });
    render(<KidPanel ctx={ctx} child={child({ week: { ...positiveWeek(), jokers: { total: 0, left: 0 } } })} onBack={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /Autre chose/ }));
    expect(screen.getByRole("note").textContent).toBe("Seulement noté dans le journal, aucun point n'est retiré.");
    cleanup();
    panel();
    fireEvent.click(screen.getByRole("button", { name: /Autre chose/ }));
    expect(screen.getByRole("button", { name: "Retirer" })).toBeTruthy();
    expect(screen.getByLabelText("Points")).toBeTruthy();
  });
});
