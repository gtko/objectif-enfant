import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { api } from "../src/data/api";
import { nextSettleAt } from "@objectif-enfant/core";
import { KidsTab, validatedText } from "../src/pages/KidsTab";
import { ART_SRC } from "../src/ui/art";
import { child, event, jokerEvent, makeCtx, dailyFamily, positiveFamily, positiveWeek, rewards } from "./parent-fixtures";

vi.mock("../src/data/api", async () => {
  const { apiMock } = await import("./parent-fixtures");
  return { api: apiMock(), ApiError: Error, assetUrl: (p: string | null) => (p ? `http://api${p}` : null) };
});

const m = vi.mocked(api);
vi.mock("canvas-confetti", () => ({ default: vi.fn() }));
beforeEach(() => {
  vi.clearAllMocks();
  m.child.mockResolvedValue({ child: child(), events: [event({ id: "e0", undone: true, label: "Annulé" }), event()] });
});
afterEach(cleanup);

const card = () => screen.getByRole("heading", { name: "Léo" }).closest("article") as HTMLElement;

describe("<KidsTab> sans enfant", () => {
  it("montre Pépite et ouvre l'ajout d'un enfant", async () => {
    const ctx = makeCtx({ children: [] });
    m.addChild.mockResolvedValue({ child: child() });
    render(<KidsTab ctx={ctx} />);
    expect(screen.getByRole("heading", { name: "Ajoute ton premier enfant" })).toBeTruthy();
    expect(screen.getByText(/reçoit 50 points/)).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /Ajouter un enfant/ })).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Ajouter un enfant" }));
    const ajouter = screen.getByRole("button", { name: "Ajouter" }) as HTMLButtonElement;
    expect(ajouter.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Prénom"), { target: { value: "Léo" } });
    fireEvent.click(ajouter);
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Bienvenue Léo !"));
    expect(m.addChild).toHaveBeenCalledWith({ name: "Léo", emoji: "🦊", color: "#ff8a3d" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("signale l'échec de l'ajout", async () => {
    const ctx = makeCtx({ children: [] });
    m.addChild.mockRejectedValue(new Error("non"));
    render(<KidsTab ctx={ctx} />);
    fireEvent.click(screen.getByRole("button", { name: "Ajouter un enfant" }));
    fireEvent.change(screen.getByLabelText("Prénom"), { target: { value: "Zoé" } });
    fireEvent.click(screen.getByRole("button", { name: "Ajouter" }));
    await waitFor(() => expect(ctx.fail).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: "Fermer" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("<KidsTab> tableau de bord", () => {
  it("affiche le bandeau, la carte illustrée et la dernière action", async () => {
    render(<KidsTab ctx={makeCtx()} parentName="Grégoire" />);
    expect(screen.getByText("Bonjour Grégoire")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toMatch(/^Bilan de la semaine dans /);
    expect(screen.getByText("42 / 50")).toBeTruthy();
    expect(screen.getByText("160 pts")).toBeTruthy();
    const c = card();
    expect(within(c).getByText(/160 pts · 8,00/)).toBeTruthy();
    expect(within(c).getByRole("img", { name: "42 sur 50" })).toBeTruthy();
    expect(within(c).getByRole("img", { name: "Léo" })).toBeTruthy();
    expect(await within(c).findByText("A crié sur sa sœur")).toBeTruthy();
    expect(within(c).getByText("-1").className).toBe("minus");
    expect(c.querySelector(`img[src="${ART_SRC["bh-shout"]}"]`)).toBeTruthy();
    const add = screen.getByRole("button", { name: "Ajouter un enfant" });
    expect(add.className).toContain("dashed");
    fireEvent.click(add);
    expect(screen.getByRole("dialog", { name: "Nouvel enfant" })).toBeTruthy();
  });

  it("affiche « aucune action » et un bandeau sans semaine ouverte", async () => {
    m.child.mockResolvedValue({ child: child(), events: [] });
    render(<KidsTab ctx={makeCtx({ children: [child({ week: null })] })} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Votre semaine commence");
    expect(screen.queryByText(/points gardés/)).toBeNull();
    expect(await screen.findByText("Aucune action récente")).toBeTruthy();
  });

  it("montre une dernière action positive en menthe et ignore une erreur de chargement", async () => {
    m.child.mockResolvedValueOnce({ child: child(), events: [event({ delta: 2, kind: "bonus", label: "A aidé" })] })
      .mockRejectedValueOnce(new Error("réseau"));
    render(<KidsTab ctx={makeCtx({ children: [child(), child({ id: "c2", name: "Emma" })] })} />);
    expect((await screen.findByText("+2", { selector: "b" })).className).toBe("plus");
  });

  it("retire un point et donne un bravo depuis la carte, avec annulation", async () => {
    const ctx = makeCtx();
    m.tap.mockResolvedValueOnce({ event: event({ id: "n1", delta: -1 }) }).mockResolvedValueOnce({ event: event({ id: "n2", delta: 1 }) });
    m.undo.mockResolvedValue({ child: child() });
    const onOpen = vi.fn();
    render(<KidsTab ctx={ctx} />);
    fireEvent.click(within(card()).getByRole("button", { name: "− 1 point" }));
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledTimes(1));
    expect(m.tap).toHaveBeenCalledWith("c1", { kind: "penalty", points: 1, label: "Point retiré", emoji: "😬" });
    const [text, action] = vi.mocked(ctx.toast).mock.calls[0] ?? [];
    expect(text).toBe("Point retiré · -1 pour Léo");
    action?.run();
    await waitFor(() => expect(m.undo).toHaveBeenCalledWith("n1"));
    fireEvent.click(within(card()).getByRole("button", { name: "Bravo à Léo : +1 point" }));
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledTimes(2));
    expect(m.tap).toHaveBeenLastCalledWith("c1", { kind: "bonus", points: 1, label: "Bravo", emoji: "🌟" });
    expect(vi.mocked(ctx.toast).mock.calls[1]?.[0]).toBe("Bravo · +1 pour Léo");
    expect(screen.queryByRole("heading", { name: /Règle pas respectée/ })).toBeNull();
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("donne le nombre de points choisi en un appui, et dit quand le plafond l'a rogné", async () => {
    const ctx = makeCtx();
    m.tap.mockResolvedValueOnce({ event: event({ kind: "bonus", delta: 3 }) }).mockResolvedValueOnce({ event: event({ kind: "bonus", delta: 2 }) });
    render(<KidsTab ctx={ctx} />);
    const amounts = within(within(card()).getByRole("group", { name: "Points pour Bravo à Léo" }));
    expect(amounts.getAllByRole("button").map((b) => b.textContent)).toEqual(["+1", "+2", "+3", "+5"]);
    fireEvent.click(amounts.getByText("+3"));
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Bravo · +3 pour Léo", expect.anything()));
    expect(m.tap).toHaveBeenCalledWith("c1", { kind: "bonus", points: 3, label: "Bravo", emoji: "🌟" });
    await waitFor(() => expect((amounts.getByText("+5") as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(amounts.getByText("+5"));
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Bravo · +2 pour Léo (plafond atteint, 5 demandés)", expect.anything()));
  });

  it("désactive les actions rapides aux bornes et signale un échec", async () => {
    const ctx = makeCtx({ children: [child({ week: { id: "w", startAt: 0, endAt: Date.now() + 1000, max: 50, score: 0, paused: false } })] });
    m.tap.mockRejectedValue(new Error("non"));
    render(<KidsTab ctx={ctx} />);
    expect((screen.getByRole("button", { name: "− 1 point" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Bravo à Léo : +1 point" }));
    await waitFor(() => expect(ctx.fail).toHaveBeenCalled());
    cleanup();
    render(<KidsTab ctx={makeCtx({ children: [child({ week: { id: "w", startAt: 0, endAt: 1, max: 50, score: 50, paused: false } })] })} />);
    expect((screen.getByRole("button", { name: "Bravo à Léo : +1 point" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("affiche le prix avec le coup de pouce des parents dans la boutique du tableau de bord", () => {
    const boosted = { ...rewards[1]!, costPoints: 1000, boostPercent: 50 };
    render(<KidsTab ctx={makeCtx({ rewards: [boosted] })} />);
    const item = screen.getByText("Soirée film").closest(".p-shop-item") as HTMLElement;
    expect(within(item).getByText("500 pts")).toBeTruthy();
    expect(item.textContent).toMatch(/≈ 25,00\s€ · coup de pouce −50 %/);
  });

  it("montre les 3 premières récompenses actives et l'astuce de Pépite", () => {
    const onShop = vi.fn();
    render(<KidsTab ctx={makeCtx()} onShop={onShop} />);
    const shop = screen.getByRole("region", { name: "Boutique de la famille" });
    const titles = [...shop.querySelectorAll(".p-shop-item .t div:first-child")].map((d) => d.textContent);
    expect(titles).toEqual(["Soirée film", "Crédits de jeu", "Jeux vidéo"]);
    expect(within(shop).getByText("180 pts")).toBeTruthy();
    expect(shop.querySelector('img[src="http://api/files/photo.webp"]')).toBeTruthy();
    expect(screen.getByText(/1 point vaut 0,05/)).toBeTruthy();
    expect(screen.getByText(/c'est 2,50/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Gérer la boutique/ }));
    expect(onShop).toHaveBeenCalled();
  });

  it("dit quand la boutique est vide", () => {
    render(<KidsTab ctx={makeCtx({ rewards: [] })} />);
    expect(screen.getByText("Aucune récompense pour l'instant.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Gérer la boutique/ })).toBeNull();
  });

  it("ouvre la fiche au clic ou à la touche Entrée, puis revient", async () => {
    m.child.mockResolvedValue({ child: child(), events: [] });
    render(<KidsTab ctx={makeCtx()} />);
    fireEvent.click(screen.getByRole("heading", { name: "Léo" }));
    expect(await screen.findByRole("heading", { name: /Règle pas respectée/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Tous les enfants/ }));
    fireEvent.keyDown(within(card()).getByRole("button", { name: "Bravo à Léo : +1 point" }), { key: "Enter" });
    expect(screen.queryByRole("heading", { name: /Règle pas respectée/ })).toBeNull();
    fireEvent.keyDown(card(), { key: "a" });
    expect(screen.queryByRole("heading", { name: /Règle pas respectée/ })).toBeNull();
    fireEvent.keyDown(card(), { key: " " });
    expect(await screen.findByRole("heading", { name: /Règle pas respectée/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Tous les enfants/ }));
    fireEvent.keyDown(card(), { key: "Enter" });
    expect(await screen.findByRole("heading", { name: /Règle pas respectée/ })).toBeTruthy();
  });
});

describe("<KidsTab> au rythme d'un jour", () => {
  /** Fin de la journée en cours : ce soir à 20 h (ou demain si 20 h est passé). */
  const tonight = () => nextSettleAt(Date.now(), dailyFamily.timezone, dailyFamily.settleDays, dailyFamily.settleHour);
  const today = (endAt: number) => ({ id: "w1", startAt: 0, endAt, max: 10, score: 8, paused: false });
  const daily = (kid = child({ week: today(tonight()) })) => makeCtx({ family: dailyFamily, children: [kid] });

  it("propose de valider la journée et annonce les points versés", async () => {
    const ctx = daily();
    m.settleNow.mockResolvedValueOnce({ settled: 1, results: [{ childId: "c1", earned: 8, max: 10 }] }).mockRejectedValueOnce(new Error("non"));
    render(<KidsTab ctx={ctx} parentName="Grégoire" />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toMatch(/^Bilan de la journée dans /);
    expect(screen.getByText(/10 points par jour/).textContent).toMatch(/soit 3,50\s€ par semaine/);
    const button = screen.getByRole("button", { name: "Valider la journée" });
    window.confirm = vi.fn(() => false);
    fireEvent.click(button);
    expect(m.settleNow).not.toHaveBeenCalled();
    window.confirm = vi.fn(() => true);
    fireEvent.click(button);
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Journée validée : Léo +8"));
    expect(ctx.reload).toHaveBeenCalled();
    fireEvent.click(button);
    await waitFor(() => expect(ctx.fail).toHaveBeenCalled());
    await waitFor(() => expect((button as HTMLButtonElement).disabled).toBe(false));
  });

  it("une fois validée, la journée ne se valide plus avant le lendemain", () => {
    render(<KidsTab ctx={daily(child({ week: today(tonight() + 86_400_000) }))} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Journée validée, à demain !");
    expect(screen.getByText(/une nouvelle journée a commencé/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Rouvrir la journée" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Valider la journée" })).toBeNull();
  });

  it("sans journée ouverte, rien à valider ; à la semaine, pas de bouton", () => {
    render(<KidsTab ctx={daily(child({ week: null }))} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Votre journée commence");
    expect(screen.queryByRole("button", { name: "Valider la journée" })).toBeNull();
    cleanup();
    render(<KidsTab ctx={makeCtx()} />);
    expect(screen.queryByRole("button", { name: "Valider la journée" })).toBeNull();
    expect(screen.getByText(/50 points par semaine/).textContent).not.toMatch(/soit/);
  });

  it("résume la validation enfant par enfant", () => {
    const kids = [{ id: "c1", name: "Léo" }, { id: "c2", name: "Mia" }];
    expect(validatedText([{ childId: "c1", earned: 8, max: 10 }, { childId: "c2", earned: 10, max: 10 }], kids)).toBe("Journée validée : Léo +8, Mia +10");
    expect(validatedText([{ childId: "zz", earned: 3, max: 10 }], kids)).toBe("Journée validée : ? +3");
    expect(validatedText([], kids)).toBe("Journée déjà validée");
  });

  it("accueille le premier enfant avec les points du jour", () => {
    render(<KidsTab ctx={makeCtx({ family: dailyFamily, children: [] })} />);
    expect(screen.getByText(/Chaque jour il reçoit 10 points/)).toBeTruthy();
  });
});

describe("<KidsTab> en méthode positive", () => {
  it("le bouton rouge note une règle oubliée et coûte un joker, même à zéro", async () => {
    m.child.mockResolvedValue({ child: child(), events: [jokerEvent()] });
    const ctx = makeCtx({ family: positiveFamily, children: [child({ week: positiveWeek(1, 0) })] });
    m.tap.mockResolvedValue({ event: jokerEvent({ id: "n1" }) });
    render(<KidsTab ctx={ctx} />);
    expect(screen.getByText("points gagnés")).toBeTruthy();
    expect(screen.getByText("Pépite versera les points gagnés dans les cagnottes.")).toBeTruthy();
    expect(within(card()).getByText("Jokers : 1 / 3")).toBeTruthy();
    expect((await within(card()).findByText("−1 joker")).className).toBe("joker");
    expect(card().querySelector(".p-last")?.className).toBe("p-last joker");
    expect(within(card()).queryByRole("button", { name: "− 1 point" })).toBeNull();
    const rule = within(card()).getByRole("button", { name: "Règle oubliée" }) as HTMLButtonElement;
    expect([rule.textContent, rule.disabled]).toEqual(["− 1 joker", false]);
    fireEvent.click(rule);
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledTimes(1));
    expect(m.tap).toHaveBeenCalledWith("c1", { kind: "penalty", points: 1, label: "Règle oubliée", emoji: "😬" });
    expect(vi.mocked(ctx.toast).mock.calls[0]?.[0]).toBe("Règle oubliée · un joker en moins pour Léo (il n'en reste plus)");
  });

  it("sans joker dans la famille, le bouton dit seulement « Règle oubliée »", () => {
    const week = { ...positiveWeek(), jokers: { total: 0, left: 0 } };
    render(<KidsTab ctx={makeCtx({ family: { ...positiveFamily, jokers: 0 }, children: [child({ week })] })} />);
    expect(within(card()).getByRole("button", { name: "Règle oubliée" }).textContent).toBe("Règle oubliée");
    expect(within(card()).queryByText(/Jokers :/)).toBeNull();
  });

  it("présente la méthode positive à la famille sans enfant", () => {
    render(<KidsTab ctx={makeCtx({ family: positiveFamily, children: [] })} />);
    expect(screen.getByText("Chaque jour il part de zéro et gagne jusqu'à 10 points avec ses bonnes actions. Rien ne lui en retire.")).toBeTruthy();
  });
});
