import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { api } from "../src/data/api";
import type { Behavior, Child, Family, Redemption, Reward } from "../src/data/types";
import type { ParentCtx, ParentData } from "../src/pages/ParentApp";
import { PurchasesTab } from "../src/pages/PurchasesTab";
import { DEFAULT_REWARD_ART, eurosToCents, RewardsTab } from "../src/pages/RewardsTab";
import { DEFAULT_BEHAVIOR_ART, RulesTab } from "../src/pages/RulesTab";
import { SettingsTab } from "../src/pages/SettingsTab";

const family: Family = { id: "f", name: "Martin", timezone: "Europe/Paris", weeklyPoints: 50, centsPerPoint: 5, currency: "EUR", settleDow: 5, settleHour: 18 };
const leo: Child = { id: "c1", name: "Léo", emoji: "🦊", color: "#ff8a3d", avatarUrl: null, wallet: 60, targetRewardId: null, week: null, lastWeek: null };
const behavior = (id: string, kind: Behavior["kind"], extra: Partial<Behavior> = {}): Behavior => ({
  id, kind, title: `Comportement ${id}`, emoji: "🙊", points: 1, active: true, sort: 0, ...extra,
});
const reward = (id: string, extra: Partial<Reward> = {}): Reward => ({
  id, title: `Récompense ${id}`, description: null, emoji: "🎁", imageUrl: null, imageKey: null, costPoints: 100, realCents: null, active: true, sort: 0, ...extra,
});
const purchase = (id: string, extra: Partial<Redemption> = {}): Redemption => ({
  id, childId: "c1", rewardId: "r1", title: `Achat ${id}`, emoji: "i:rw-pizza", costPoints: 40, status: "pending", createdAt: Date.now(), ...extra,
});

function makeCtx(data: Partial<ParentData> = {}): ParentCtx {
  return {
    data: { family, children: [leo], behaviors: [], rewards: [], pending: [], ...data } as ParentData,
    reload: vi.fn().mockResolvedValue(undefined),
    toast: vi.fn(),
    fail: vi.fn(),
  };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("<RulesTab>", () => {
  it("montre un état vide illustré pour chaque liste", () => {
    render(<RulesTab ctx={makeCtx()} />);
    expect(screen.getByRole("heading", { name: "Aucune règle pour l'instant" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Aucune bonne action pour l'instant" })).toBeTruthy();
  });

  it("liste les règles illustrées et crée une règle avec l'illustration par défaut", async () => {
    const add = vi.spyOn(api, "addBehavior").mockResolvedValue({ behavior: behavior("n", "rule") });
    const ctx = makeCtx({ behaviors: [behavior("r1", "rule", { points: 2 }), behavior("b1", "bonus", { active: false })] });
    render(<RulesTab ctx={ctx} />);
    expect(screen.getByText("−2 pts")).toBeTruthy();
    expect(screen.getByText("+1 pt")).toBeTruthy();
    expect(screen.getByText("En pause")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Nouvelle règle" }));
    const dialog = screen.getByRole("dialog", { name: "Règle" });
    expect(within(dialog).getByRole("button", { name: "Cris" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.change(within(dialog).getByLabelText("Intitulé"), { target: { value: "Crier" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Bagarre" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(add).toHaveBeenCalledWith({ kind: "rule", title: "Crier", emoji: "i:bh-fight", points: 1 }));
    expect(ctx.reload).toHaveBeenCalled();
  });

  it("modifie, signale l'échec puis supprime une bonne action", async () => {
    expect(DEFAULT_BEHAVIOR_ART).toEqual({ rule: "i:bh-shout", bonus: "i:bh-star" });
    const ctx = makeCtx({ behaviors: [behavior("b1", "bonus")] });
    const update = vi.spyOn(api, "updateBehavior").mockRejectedValue(new Error("non"));
    const remove = vi.spyOn(api, "removeBehavior").mockResolvedValue({ ok: true });
    window.confirm = vi.fn(() => true);
    render(<RulesTab ctx={ctx} />);
    fireEvent.click(screen.getByRole("button", { name: "Modifier Comportement b1" }));
    fireEvent.click(screen.getByLabelText(/Active/));
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(ctx.fail).toHaveBeenCalled());
    expect(update).toHaveBeenCalledWith("b1", expect.objectContaining({ active: false }));
    fireEvent.click(screen.getByRole("button", { name: "Supprimer" }));
    await waitFor(() => expect(remove).toHaveBeenCalledWith("b1"));
  });

  it("ouvre une nouvelle bonne action avec l'étoile", () => {
    render(<RulesTab ctx={makeCtx()} />);
    fireEvent.click(screen.getByRole("button", { name: "Nouvelle bonne action" }));
    expect(screen.getByRole("button", { name: "Étoile" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.change(screen.getByLabelText(/Points ajoutés/), { target: { value: "3" } });
    expect((screen.getByLabelText(/Points ajoutés/) as HTMLInputElement).value).toBe("3");
  });
});

describe("<RewardsTab>", () => {
  it("convertit les euros saisis", () => {
    expect(eurosToCents("9,99")).toBe(999);
    expect(eurosToCents(" ")).toBeNull();
    expect(Number.isNaN(eurosToCents("abc"))).toBe(true);
  });

  it("montre la boutique vide et crée une récompense avec le cadeau par défaut", async () => {
    const add = vi.spyOn(api, "addReward").mockResolvedValue({ reward: reward("n") });
    const ctx = makeCtx();
    render(<RewardsTab ctx={ctx} />);
    expect(screen.getByRole("heading", { name: "La boutique est vide" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Créer une récompense" }));
    expect(DEFAULT_REWARD_ART).toBe("i:rw-gift");
    expect(screen.getByRole("button", { name: "Cadeau" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.change(screen.getByLabelText("Nom"), { target: { value: "Pizza" } });
    fireEvent.change(screen.getByLabelText(/Valeur réelle/), { target: { value: "9,99" } });
    fireEvent.click(screen.getByRole("button", { name: "Utiliser" }));
    expect((screen.getByLabelText(/Coût en points/) as HTMLInputElement).value).toBe("200");
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Le vendredi" } });
    fireEvent.click(screen.getByRole("button", { name: "Pizza" }));
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(add).toHaveBeenCalledWith(expect.objectContaining({
      title: "Pizza", description: "Le vendredi", emoji: "i:rw-pizza", costPoints: 200, realCents: 999, active: true,
    })));
    expect(ctx.reload).toHaveBeenCalled();
  });

  it("affiche les prix en points et en euros, puis modifie et supprime", async () => {
    const ctx = makeCtx({ rewards: [reward("r1", { realCents: 500, description: "Au parc", active: false, imageUrl: "/files/a.png" })] });
    const upload = vi.spyOn(api, "upload").mockResolvedValueOnce({ key: "k1", url: "/files/k1.png" }).mockRejectedValueOnce(new Error("trop gros"));
    const update = vi.spyOn(api, "updateReward").mockResolvedValue({ reward: reward("r1") });
    const remove = vi.spyOn(api, "removeReward").mockResolvedValue({ ok: true });
    window.confirm = vi.fn(() => true);
    render(<RewardsTab ctx={ctx} />);
    const tile = screen.getByText("Récompense r1").closest("button") as HTMLElement;
    expect(tile.textContent).toContain("100 pts");
    expect(tile.textContent).toMatch(/5,00\s€/);
    expect(tile.textContent).toContain("Vaut");
    expect(tile.textContent).toContain("Masquée");
    fireEvent.click(tile);
    const file = new File(["x"], "a.png", { type: "image/png" });
    fireEvent.change(screen.getByLabelText(/Image/), { target: { files: [file] } });
    await waitFor(() => expect(upload).toHaveBeenCalled());
    fireEvent.change(screen.getByLabelText(/Image/), { target: { files: [file] } });
    await waitFor(() => expect(ctx.fail).toHaveBeenCalled());
    fireEvent.click(screen.getByLabelText(/Visible dans la boutique/));
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(update).toHaveBeenCalledWith("r1", expect.objectContaining({ imageKey: "k1", active: true, realCents: 500 })));
    fireEvent.click(tile);
    fireEvent.click(screen.getByRole("button", { name: "Supprimer" }));
    await waitFor(() => expect(remove).toHaveBeenCalledWith("r1"));
  });

  it("signale l'échec de l'enregistrement", async () => {
    vi.spyOn(api, "addReward").mockRejectedValue(new Error("non"));
    const ctx = makeCtx({ rewards: [reward("r1")] });
    render(<RewardsTab ctx={ctx} />);
    fireEvent.click(screen.getByRole("button", { name: "Nouvelle récompense" }));
    fireEvent.change(screen.getByLabelText("Nom"), { target: { value: "Film" } });
    fireEvent.change(screen.getByLabelText(/Coût en points/), { target: { value: "0" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(ctx.fail).toHaveBeenCalled());
  });
});

describe("<PurchasesTab>", () => {
  it("montre la mascotte cadeau quand rien n'attend", () => {
    render(<PurchasesTab ctx={makeCtx()} />);
    expect(screen.getByRole("heading", { name: "Aucun achat en attente" })).toBeTruthy();
  });

  it("liste les achats illustrés, les remet ou les annule", async () => {
    const deliver = vi.spyOn(api, "deliver").mockResolvedValue({ ok: true });
    const cancel = vi.spyOn(api, "cancelRedemption").mockRejectedValue(new Error("non"));
    const ctx = makeCtx({ pending: [purchase("p1"), purchase("p2", { childId: "inconnu" })] });
    render(<PurchasesTab ctx={ctx} />);
    expect(screen.getAllByText("À remettre")).toHaveLength(2);
    expect(screen.getByText("Léo")).toBeTruthy();
    expect(screen.getByText("?")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "C'est donné" })[0] as HTMLElement);
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Remis"));
    expect(deliver).toHaveBeenCalledWith("p1");
    fireEvent.click(screen.getAllByRole("button", { name: "Annuler" })[1] as HTMLElement);
    await waitFor(() => expect(ctx.fail).toHaveBeenCalled());
    expect(cancel).toHaveBeenCalledWith("p2");
  });
});

describe("<SettingsTab>", () => {
  it("présente les réglages en cartes et enregistre", async () => {
    const update = vi.spyOn(api, "updateFamily").mockResolvedValueOnce({ family }).mockRejectedValueOnce(new Error("non"));
    const ctx = makeCtx();
    render(<SettingsTab ctx={ctx} onLogout={() => undefined} />);
    for (const name of ["La semaine", "Valeur des points", "Ajouter un parent", "Actions"]) {
      expect(screen.getByRole("heading", { name }).closest("section")?.className).toContain("card");
    }
    fireEvent.change(screen.getByLabelText("Nom de la famille"), { target: { value: "Durand" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Réglages enregistrés"));
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ name: "Durand" }));
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(ctx.fail).toHaveBeenCalled());
  });

  it("fait le bilan, ajoute un parent et déconnecte", async () => {
    vi.spyOn(api, "settleNow").mockResolvedValue({ settled: 2 });
    const addParent = vi.spyOn(api, "addParent").mockResolvedValue({ parent: { id: "p" } });
    window.confirm = vi.fn(() => true);
    const onLogout = vi.fn();
    const ctx = makeCtx();
    render(<SettingsTab ctx={ctx} onLogout={onLogout} />);
    fireEvent.click(screen.getByRole("button", { name: "Faire le bilan de la semaine maintenant" }));
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Bilan fait pour 2 enfant(s)"));
    fireEvent.change(screen.getByPlaceholderText("Prénom"), { target: { value: "Maman" } });
    fireEvent.change(screen.getByPlaceholderText("E-mail"), { target: { value: "maman@exemple.fr" } });
    fireEvent.change(screen.getByPlaceholderText(/Mot de passe provisoire/), { target: { value: "motdepasse" } });
    fireEvent.click(screen.getByRole("button", { name: "Ajouter" }));
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Maman peut maintenant se connecter"));
    expect(addParent).toHaveBeenCalledWith({ name: "Maman", email: "maman@exemple.fr", password: "motdepasse" });
    fireEvent.click(screen.getByRole("button", { name: "Se déconnecter" }));
    expect(onLogout).toHaveBeenCalled();
  });
  it("signale les échecs du bilan et de l'ajout de parent, et suit les champs", async () => {
    vi.spyOn(api, "settleNow").mockRejectedValue(new Error("non"));
    vi.spyOn(api, "addParent").mockRejectedValue(new Error("non"));
    const ctx = makeCtx();
    render(<SettingsTab ctx={ctx} onLogout={() => undefined} />);
    window.confirm = vi.fn(() => false);
    fireEvent.click(screen.getByRole("button", { name: "Faire le bilan de la semaine maintenant" }));
    expect(ctx.fail).not.toHaveBeenCalled();
    window.confirm = vi.fn(() => true);
    fireEvent.click(screen.getByRole("button", { name: "Faire le bilan de la semaine maintenant" }));
    await waitFor(() => expect(ctx.fail).toHaveBeenCalledTimes(1));
    fireEvent.change(screen.getByLabelText("Fuseau horaire"), { target: { value: "Europe/Brussels" } });
    expect((screen.getByLabelText("Fuseau horaire") as HTMLInputElement).value).toBe("Europe/Brussels");
    fireEvent.change(screen.getByLabelText("Jour du bilan"), { target: { value: "0" } });
    fireEvent.change(screen.getByPlaceholderText("Prénom"), { target: { value: "Maman" } });
    fireEvent.change(screen.getByPlaceholderText("E-mail"), { target: { value: "maman@exemple.fr" } });
    fireEvent.change(screen.getByPlaceholderText(/Mot de passe provisoire/), { target: { value: "motdepasse" } });
    fireEvent.click(screen.getByRole("button", { name: "Ajouter" }));
    await waitFor(() => expect(ctx.fail).toHaveBeenCalledTimes(2));
  });
});
