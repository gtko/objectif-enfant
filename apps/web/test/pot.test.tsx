import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import confetti from "canvas-confetti";
import { api } from "../src/data/api";
import type { Pot } from "../src/data/types";
import { DEFAULT_POT_ART, PotCard, readTarget, TEAM_BONUSES } from "../src/pages/Pot";
import { RewardsTab } from "../src/pages/RewardsTab";
import { giftChoices, potStatus, teamText } from "../src/ui/format";
import { dailyFamily, makeCtx } from "./parent-fixtures";

vi.mock("canvas-confetti", () => ({ default: vi.fn() }));
vi.mock("../src/data/api", async () => {
  const { apiMock } = await import("./parent-fixtures");
  return { api: apiMock(), ApiError: Error, assetUrl: (p: string | null) => (p ? `http://api${p}` : null) };
});

const pot = (over: Partial<Pot> = {}): Pot => ({
  id: "p1", title: "Sortie au parc", emoji: "i:rw-park", target: 100, saved: 0, teamBonus: 0, teamPoints: 0, status: "active", shares: [], ...over,
});

const m = vi.mocked(api);
beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("mots de la cagnotte commune", () => {
  it("propose des montants que l'enfant peut vraiment donner, « tout ce qu'il faut » en dernier", () => {
    expect(giftChoices(60, 100)).toEqual([1, 5, 10, 20, 50, 60]);
    expect(giftChoices(7, 100)).toEqual([1, 5, 7]);
    expect(giftChoices(60, 12)).toEqual([1, 5, 10, 12]);
    expect(giftChoices(10, 100)).toEqual([1, 5, 10]);
    expect(giftChoices(0, 100)).toEqual([]);
    expect(giftChoices(60, 0)).toEqual([]);
    expect(giftChoices(60, -5)).toEqual([]);
  });
  it("explique le bonus d'équipe selon le rythme", () => {
    expect(teamText(2, "journée")).toBe("+2 points chaque journée réussie par tous les enfants");
    expect(teamText(1, "semaine")).toBe("+1 point chaque semaine réussie par tous les enfants");
  });
  it("dit où en est le projet", () => {
    expect(potStatus({ saved: 0, target: 100, status: "active" })).toBe("100 points à réunir ensemble");
    expect(potStatus({ saved: 60, target: 100, status: "active" })).toBe("Encore 40 points et c'est gagné !");
    expect(potStatus({ saved: 99, target: 100, status: "active" })).toBe("Encore 1 point et c'est gagné !");
    expect(potStatus({ saved: 100, target: 100, status: "reached" })).toBe("Objectif atteint, bravo à tous !");
  });
  it("n'accepte qu'un objectif entier entre 10 et 5 000 points", () => {
    expect(readTarget(" 100 ")).toBe(100);
    expect(readTarget("10")).toBe(10);
    expect(readTarget("5000")).toBe(5000);
    expect([readTarget("9"), readTarget("5001"), readTarget(""), readTarget("  "), readTarget("12.5"), readTarget("abc")]).toEqual([null, null, null, null, null, null]);
  });
});

describe("<PotCard> sans projet", () => {
  it("explique l'idée et crée le projet avec son objectif, son bonus d'équipe et son illustration", async () => {
    const ctx = makeCtx({ family: dailyFamily });
    m.createPot.mockResolvedValue({ pot: pot() });
    render(<PotCard ctx={ctx} />);
    const card = within(screen.getByRole("region", { name: "Projet de famille" }));
    expect(card.getByText(/cagnotte commune, ensemble/)).toBeTruthy();
    fireEvent.click(card.getByRole("button", { name: "Créer un projet de famille" }));
    const dlg = within(screen.getByRole("dialog", { name: "Nouveau projet de famille" }));
    const launch = dlg.getByRole("button", { name: "Lancer le projet" }) as HTMLButtonElement;
    expect(launch.disabled).toBe(true);
    fireEvent.change(dlg.getByLabelText("Nom"), { target: { value: " Sortie au parc " } });
    expect(launch.disabled).toBe(false);
    expect(dlg.getByText("≈ 5,00 €, à réunir tous ensemble")).toBeTruthy();
    fireEvent.change(dlg.getByLabelText(/Objectif en points/), { target: { value: "" } });
    expect(dlg.getByText("entre 10 et 5000 points")).toBeTruthy();
    expect(launch.disabled).toBe(true);
    fireEvent.click(launch);
    expect(m.createPot).not.toHaveBeenCalled();
    fireEvent.change(dlg.getByLabelText(/Objectif en points/), { target: { value: "200" } });
    const bonus = dlg.getByLabelText(/Bonus d'équipe/) as HTMLSelectElement;
    expect([...bonus.options].map((o) => o.textContent)).toEqual(["Pas de bonus d'équipe", "+1 point par journée réussie par tous", "+2 points par journée réussie par tous", "+5 points par journée réussie par tous"]);
    expect([...bonus.options].map((o) => Number(o.value))).toEqual(TEAM_BONUSES);
    expect(dlg.getByText(/facultatif : la cagnotte monte toute seule/)).toBeTruthy();
    fireEvent.change(bonus, { target: { value: "2" } });
    expect(dlg.getByText("la cagnotte gagne +2 points chaque journée réussie par tous les enfants (au moins 80 % des points gardés)")).toBeTruthy();
    fireEvent.click(launch);
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Projet de famille lancé : les enfants le voient sur leur tablette"));
    expect(m.createPot).toHaveBeenCalledWith({ title: "Sortie au parc", emoji: DEFAULT_POT_ART, targetPoints: 200, teamBonus: 2 });
    expect(ctx.reload).toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("reste ouverte et prévient si la création échoue", async () => {
    const ctx = makeCtx();
    m.createPot.mockRejectedValue(new Error("déjà en cours"));
    render(<PotCard ctx={ctx} />);
    fireEvent.click(screen.getByRole("button", { name: "Créer un projet de famille" }));
    fireEvent.change(screen.getByLabelText("Nom"), { target: { value: "Zoo" } });
    fireEvent.click(screen.getByRole("button", { name: "Lancer le projet" }));
    await waitFor(() => expect(ctx.fail).toHaveBeenCalled());
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(ctx.toast).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Fermer" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("<PotCard> avec un projet", () => {
  const shared = pot({ saved: 12, teamBonus: 2, teamPoints: 4, shares: [{ childId: "c1", name: "Léo", points: 7 }, { childId: "c2", name: "Mia", points: 1 }] });

  it("montre la jauge, la part de chacun et le bonus d'équipe", () => {
    render(<PotCard ctx={makeCtx({ pot: shared, family: dailyFamily })} />);
    const card = within(screen.getByRole("region", { name: "Projet de famille" }));
    expect(card.getByRole("heading", { name: "Sortie au parc" })).toBeTruthy();
    expect(card.getByText("12 / 100 pts")).toBeTruthy();
    expect(card.getByText("Encore 88 points et c'est gagné ! · 100 pts ≈ 5,00 €")).toBeTruthy();
    expect(card.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Léo : 7 pts", "Mia : 1 pt", "En équipe : 4 pts", "Bonus d'équipe : +2 points chaque journée réussie par tous les enfants"]);
    expect(card.queryByRole("button", { name: /fêté/ })).toBeNull();
  });

  it("sans versement ni bonus, n'affiche aucune part", () => {
    render(<PotCard ctx={makeCtx({ pot: pot() })} />);
    expect(screen.queryAllByRole("listitem")).toEqual([]);
    expect(screen.getByText(/100 points à réunir ensemble/)).toBeTruthy();
  });

  it("annule après confirmation et dit ce qui est rendu aux enfants", async () => {
    const ctx = makeCtx({ pot: shared });
    const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValue(true);
    window.confirm = confirm;
    m.cancelPot.mockResolvedValueOnce({ refunded: [{ childId: "c1", points: 7 }, { childId: "c2", points: 1 }] }).mockResolvedValueOnce({ refunded: [] });
    render(<PotCard ctx={ctx} />);
    const cancel = screen.getByRole("button", { name: "Annuler le projet" });
    fireEvent.click(cancel);
    expect(confirm).toHaveBeenCalledWith("Annuler ce projet ? Les enfants récupèrent les points qu'ils ont versés.");
    expect(m.cancelPot).not.toHaveBeenCalled();
    fireEvent.click(cancel);
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Projet annulé : 8 points rendus aux enfants"));
    expect(m.cancelPot).toHaveBeenCalledWith("p1");
    expect(ctx.reload).toHaveBeenCalled();
    fireEvent.click(cancel);
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Projet annulé"));
    expect(confetti).not.toHaveBeenCalled();
  });

  it("atteint : se fête, puis laisse la place ; un échec est signalé et le bouton revient", async () => {
    const ctx = makeCtx({ pot: pot({ saved: 100, status: "reached", teamBonus: 2 }) });
    m.finishPot.mockRejectedValueOnce(new Error("réseau")).mockResolvedValueOnce({ ok: true });
    render(<PotCard ctx={ctx} />);
    expect(screen.getByText(/Objectif atteint, bravo à tous !/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Annuler le projet" })).toBeNull();
    expect(screen.queryByText(/Bonus d'équipe/)).toBeNull();
    const done = screen.getByRole("button", { name: "C'est fait, on l'a fêté !" }) as HTMLButtonElement;
    fireEvent.click(done);
    await waitFor(() => expect(ctx.fail).toHaveBeenCalled());
    await waitFor(() => expect(done.disabled).toBe(false));
    expect(confetti).not.toHaveBeenCalled();
    fireEvent.click(done);
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Sortie au parc : c'est fêté ! Place au prochain projet."));
    expect(m.finishPot).toHaveBeenCalledWith("p1");
    expect(confetti).toHaveBeenCalledTimes(1);
  });
});

describe("<RewardsTab> projet de famille", () => {
  it("présente le projet de famille dans la boutique", () => {
    render(<RewardsTab ctx={makeCtx({ pot: pot({ saved: 30 }) })} />);
    expect(screen.getByRole("region", { name: "Projet de famille" }).textContent).toContain("30 / 100 pts");
  });
});
