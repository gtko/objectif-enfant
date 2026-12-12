import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { api, type ParentAccount } from "../src/data/api";
import type { Behavior, Child, Family, Redemption, Reward } from "../src/data/types";
import type { ParentCtx, ParentData } from "../src/pages/ParentApp";
import { MIN_PASSWORD, ParentsSection } from "../src/pages/ParentsSection";
import { PurchasesTab } from "../src/pages/PurchasesTab";
import { BOOSTS, LIMITS, DEFAULT_REWARD_ART, eurosToCents, RewardsTab } from "../src/pages/RewardsTab";
import { DEFAULT_BEHAVIOR_ART, RulesTab } from "../src/pages/RulesTab";
import { DAILY_PRESET, INTEREST_RATES, SettingsTab, STREAK_BONUSES, streakHelp, WEEKLY_PRESET } from "../src/pages/SettingsTab";

const family: Family = { id: "f", name: "Martin", timezone: "Europe/Paris", periodPoints: 50, centsPerPoint: 5, currency: "EUR", settleDays: [5], settleHour: 18, interestPercent: 0, streakBonus: 0 };
const leo: Child = { id: "c1", name: "Léo", emoji: "🦊", color: "#ff8a3d", avatarUrl: null, wallet: 60, targetRewardId: null, onDemand: false, progress: { xp: 0, perfectPeriods: 0, hearts: 0, streaks: 0 }, week: null, lastWeek: null };
const behavior = (id: string, kind: Behavior["kind"], extra: Partial<Behavior> = {}): Behavior => ({
  id, kind, title: `Comportement ${id}`, emoji: "🙊", points: 1, active: true, sort: 0, ...extra,
});
const reward = (id: string, extra: Partial<Reward> = {}): Reward => ({
  id, title: `Récompense ${id}`, description: null, emoji: "🎁", imageUrl: null, imageKey: null, costPoints: 100, boostPercent: 0, cooldownDays: 0, realCents: null, active: true, sort: 0, ...extra,
});
const purchase = (id: string, extra: Partial<Redemption> = {}): Redemption => ({
  id, childId: "c1", rewardId: "r1", title: `Achat ${id}`, emoji: "i:rw-pizza", costPoints: 40, status: "pending", createdAt: Date.now(), ...extra,
});

const papa: ParentAccount = { id: "p1", name: "Papa", email: "papa@exemple.fr" };
const maman: ParentAccount = { id: "p2", name: "Maman", email: "maman@exemple.fr" };

function makeCtx(data: Partial<ParentData> = {}): ParentCtx {
  return {
    data: { family, parents: [papa, maman], children: [leo], behaviors: [], rewards: [], pending: [], ...data } as ParentData,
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
    const update = vi.spyOn(api, "updateFamily").mockResolvedValueOnce({ family, settled: 0 }).mockRejectedValueOnce(new Error("non"));
    const ctx = makeCtx();
    render(<SettingsTab ctx={ctx} meId="p1" onLogout={() => undefined} />);
    for (const name of ["Le rythme", "Valeur des points", "Les parents", "Ajouter un parent", "Mon mot de passe", "Actions"]) {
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
    vi.spyOn(api, "settleNow").mockResolvedValueOnce({ settled: 2, results: [] }).mockResolvedValueOnce({ settled: 0, results: [] });
    const addParent = vi.spyOn(api, "addParent").mockResolvedValue({ parent: { id: "p" } });
    window.confirm = vi.fn(() => true);
    const onLogout = vi.fn();
    const ctx = makeCtx();
    render(<SettingsTab ctx={ctx} meId="p1" onLogout={onLogout} />);
    fireEvent.click(screen.getByRole("button", { name: "Faire le bilan de la semaine maintenant" }));
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Bilan fait pour 2 enfant(s)"));
    fireEvent.click(screen.getByRole("button", { name: "Faire le bilan de la semaine maintenant" }));
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Bilan déjà fait pour cette semaine"));
    fireEvent.change(screen.getByPlaceholderText("Prénom"), { target: { value: "Mamie" } });
    fireEvent.change(screen.getByPlaceholderText("E-mail"), { target: { value: "mamie@exemple.fr" } });
    const provisional = screen.getByPlaceholderText(/Mot de passe provisoire/) as HTMLInputElement;
    // En clair et hors du gestionnaire de mots de passe : le navigateur ne doit ni le remplir ni l'enregistrer à la place du sien.
    expect([provisional.type, provisional.autocomplete]).toEqual(["text", "off"]);
    fireEvent.change(provisional, { target: { value: "motdepasse" } });
    fireEvent.click(screen.getByRole("button", { name: "Ajouter" }));
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Mamie peut maintenant se connecter"));
    expect(addParent).toHaveBeenCalledWith({ name: "Mamie", email: "mamie@exemple.fr", password: "motdepasse" });
    expect(ctx.reload).toHaveBeenCalled();
    expect(provisional.value).toBe("");
    fireEvent.click(screen.getByRole("button", { name: "Se déconnecter" }));
    expect(onLogout).toHaveBeenCalled();
  });
  it("signale les échecs du bilan et de l'ajout de parent, et suit les champs", async () => {
    vi.spyOn(api, "settleNow").mockRejectedValue(new Error("non"));
    vi.spyOn(api, "addParent").mockRejectedValue(new Error("non"));
    const ctx = makeCtx();
    render(<SettingsTab ctx={ctx} meId="p1" onLogout={() => undefined} />);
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

describe("<SettingsTab> rythme des points", () => {
  const dailyFamily: Family = { ...family, ...DAILY_PRESET };
  const pressed = () => within(screen.getByRole("group", { name: "Jours de validation" })).getAllByRole("button").filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.textContent);
  const row = (title: RegExp) => screen.getByText(title).closest("tr")?.textContent?.replace(/\s/g, " ");

  it("passe de 50 points par semaine à 10 points chaque soir, après confirmation", async () => {
    const update = vi.spyOn(api, "updateFamily").mockResolvedValue({ family: dailyFamily, settled: 1 });
    const ctx = makeCtx();
    render(<SettingsTab ctx={ctx} meId="p1" onLogout={() => undefined} />);
    expect(screen.queryByRole("group", { name: "Jours de validation" })).toBeNull();
    expect(row(/Une semaine parfaite/)).toBe("Une semaine parfaite (50 pts)2,50 €");
    expect(row(/Récompense à 9,99/)).toContain("200 pts · 4 semaines parfaites");

    fireEvent.change(screen.getByLabelText("Les points se gagnent"), { target: { value: "day" } });
    expect((screen.getByLabelText(/Points donnés chaque jour/) as HTMLInputElement).value).toBe("10");
    expect((screen.getByLabelText("Heure de la validation automatique") as HTMLSelectElement).value).toBe("20");
    expect(screen.queryByLabelText("Jour du bilan")).toBeNull();
    expect(pressed()).toEqual(["lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim."]);
    expect(row(/Une journée parfaite/)).toBe("Une journée parfaite (10 pts)0,50 €");
    expect(row(/Une semaine parfaite/)).toBe("Une semaine parfaite (70 pts)3,50 €");
    expect(row(/Récompense à 9,99/)).toContain("200 pts · 3 semaines parfaites");
    expect(screen.getByText(/Chaque soir à 20 h/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "dim." }));
    expect(pressed()).toEqual(["lun.", "mar.", "mer.", "jeu.", "ven.", "sam."]);
    expect(row(/Une semaine parfaite/)).toContain("(60 pts)");
    fireEvent.click(screen.getByRole("button", { name: "dim." }));

    window.confirm = vi.fn(() => false);
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(update).not.toHaveBeenCalled();
    window.confirm = vi.fn(() => true);
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Réglages enregistrés, bilan fait pour 1 enfant(s)"));
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ periodPoints: 10, settleHour: 20 }));
    expect([...(update.mock.calls[0]?.[0].settleDays ?? [])].sort()).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it("garde au moins deux jours de validation et revient à la semaine", () => {
    render(<SettingsTab ctx={makeCtx({ family: { ...dailyFamily, settleDays: [1, 2] } })} meId="p1" onLogout={() => undefined} />);
    expect((screen.getByRole("button", { name: "lun." }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "mer." }) as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "mer." }));
    expect((screen.getByRole("button", { name: "lun." }) as HTMLButtonElement).disabled).toBe(false);
    fireEvent.change(screen.getByLabelText("Les points se gagnent"), { target: { value: "week" } });
    expect((screen.getByLabelText(/Points donnés chaque semaine/) as HTMLInputElement).value).toBe(String(WEEKLY_PRESET.periodPoints));
    expect((screen.getByLabelText("Jour du bilan") as HTMLSelectElement).value).toBe("5");
    expect((screen.getByLabelText("Heure") as HTMLSelectElement).value).toBe("18");
    fireEvent.change(screen.getByLabelText("Heure"), { target: { value: "17" } });
    fireEvent.change(screen.getByLabelText(/Points donnés chaque semaine/), { target: { value: "40" } });
    fireEvent.change(screen.getByLabelText(/Valeur d'un point/), { target: { value: "10" } });
    expect(row(/Une semaine parfaite/)).toBe("Une semaine parfaite (40 pts)4,00 €");
  });

  it("au rythme d'un jour, l'action valide la journée une seule fois", async () => {
    const settle = vi.spyOn(api, "settleNow").mockResolvedValueOnce({ settled: 1, results: [] }).mockResolvedValueOnce({ settled: 0, results: [] });
    window.confirm = vi.fn(() => true);
    const ctx = makeCtx({ family: dailyFamily });
    render(<SettingsTab ctx={ctx} meId="p1" onLogout={() => undefined} />);
    fireEvent.click(screen.getByRole("button", { name: "Valider la journée maintenant" }));
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Bilan fait pour 1 enfant(s)"));
    expect(vi.mocked(window.confirm).mock.calls[0]?.[0]).toMatch(/^Valider la journée maintenant/);
    fireEvent.click(screen.getByRole("button", { name: "Valider la journée maintenant" }));
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Journée déjà validée"));
    expect(settle).toHaveBeenCalledTimes(2);
  });

  it("règle les intérêts sur l'épargne et explique ce qu'ils rapportent", async () => {
    const update = vi.spyOn(api, "updateFamily").mockResolvedValue({ family: { ...dailyFamily, interestPercent: 5 }, settled: 0 });
    const ctx = makeCtx({ family: dailyFamily });
    render(<SettingsTab ctx={ctx} meId="p1" onLogout={() => undefined} />);
    expect(screen.getByRole("heading", { name: "L'épargne" })).toBeTruthy();
    const select = screen.getByLabelText(/Intérêts sur la cagnotte/) as HTMLSelectElement;
    expect(select.value).toBe("0");
    expect([...select.options].map((o) => o.textContent)).toEqual(["Pas d'intérêts", "2 % par semaine", "5 % par semaine", "10 % par semaine"]);
    expect(INTEREST_RATES).toEqual([0, 2, 5, 10]);
    expect(screen.getByText(/Avec des intérêts, une cagnotte gardée sans achat grossit chaque semaine/)).toBeTruthy();
    fireEvent.change(select, { target: { value: "5" } });
    expect(screen.getByText("Chaque dimanche à 20 h, la cagnotte d'un enfant qui n'a rien acheté de la semaine grossit de 5 %, sans dépasser 70 points (une semaine parfaite). Exemple : 200 points gardés rapportent 10 points.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Réglages enregistrés"));
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ interestPercent: 5, periodPoints: 10 }));
    cleanup();
    // un taux réglé ailleurs (ex. 7 %) reste proposé dans la liste
    render(<SettingsTab ctx={makeCtx({ family: { ...family, interestPercent: 7 } })} meId="p1" onLogout={() => undefined} />);
    const other = screen.getByLabelText(/Intérêts sur la cagnotte/) as HTMLSelectElement;
    expect(other.value).toBe("7");
    expect([...other.options].map((o) => o.value)).toEqual(["0", "2", "5", "7", "10"]);
    expect(screen.getByText(/Chaque vendredi à 18 h, .* grossit de 7 %, sans dépasser 50 points/)).toBeTruthy();
  });

  it("règle le bonus de série, réservé au rythme quotidien", async () => {
    const update = vi.spyOn(api, "updateFamily").mockResolvedValue({ family: { ...dailyFamily, streakBonus: 10 }, settled: 0 });
    render(<SettingsTab ctx={makeCtx({ family: dailyFamily })} meId="p1" onLogout={() => undefined} />);
    const select = screen.getByLabelText(/Bonus de série/) as HTMLSelectElement;
    expect(select.disabled).toBe(false);
    expect(STREAK_BONUSES).toEqual([0, 5, 10, 20]);
    expect([...select.options].map((o) => o.textContent)).toEqual(["Pas de bonus", "+5 points par semaine réussie", "+10 points par semaine réussie", "+20 points par semaine réussie"]);
    expect(screen.getByText(/Avec un bonus, 5 bonnes journées sur 7 \(au moins 8 points gardés sur 10\)/)).toBeTruthy();
    fireEvent.change(select, { target: { value: "10" } });
    expect(screen.getByText(/Chaque dimanche à 20 h, l'enfant qui a réussi 5 journées sur 7 \(au moins 8 points gardés sur 10\) reçoit 10 points en plus/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(update).toHaveBeenCalledWith(expect.objectContaining({ streakBonus: 10 })));
    cleanup();
    // rythme hebdomadaire : le réglage est grisé et explique pourquoi ; un bonus réglé ailleurs reste proposé
    render(<SettingsTab ctx={makeCtx({ family: { ...family, streakBonus: 15 } })} meId="p1" onLogout={() => undefined} />);
    const off = screen.getByLabelText(/Bonus de série/) as HTMLSelectElement;
    expect(off.disabled).toBe(true);
    expect([...off.options].map((o) => o.value)).toEqual(["0", "5", "10", "15", "20"]);
    expect(screen.getByText(/choisis « Chaque jour » dans le rythme pour les activer/)).toBeTruthy();
    expect(streakHelp({ streakBonus: 5, periodPoints: 7, settleDays: [1, 2, 3, 4, 5], settleHour: 19 }, true)).toContain("Chaque vendredi à 19 h, l'enfant qui a réussi 5 journées sur 7 (au moins 6 points gardés sur 7) reçoit 5 points");
  });

  it("propose un coup de pouce des parents sur une récompense", async () => {
    const update = vi.spyOn(api, "updateReward").mockResolvedValue({ reward: reward("r1") });
    const ctx = makeCtx({ rewards: [reward("r1", { costPoints: 1000, boostPercent: 50 }), reward("r2", { costPoints: 300, boostPercent: 40 })] });
    render(<RewardsTab ctx={ctx} />);
    const tile = screen.getByText("Récompense r1").closest("button") as HTMLElement;
    expect(within(tile).getByText("500 pts")).toBeTruthy();
    expect(within(tile).getByText("Coup de pouce −50 %")).toBeTruthy();
    expect(within(tile).getByLabelText("au lieu de 1000 points").textContent).toBe("1000 pts");
    expect(tile.textContent).toMatch(/25,00\s€/);
    expect(tile.textContent).toContain("10 semaines parfaites");
    fireEvent.click(tile);
    const dialog = screen.getByRole("dialog", { name: "Modifier la récompense" });
    const select = within(dialog).getByLabelText(/Coup de pouce des parents/) as HTMLSelectElement;
    expect(select.value).toBe("50");
    expect(BOOSTS).toEqual([0, 25, 50, 75]);
    expect([...select.options].map((o) => o.textContent)).toEqual(["Pas de coup de pouce", "J'offre 25 % du cadeau", "J'offre 50 % du cadeau", "J'offre 75 % du cadeau"]);
    expect(within(dialog).getByText("l'enfant paie 500 pts au lieu de 1000 (10 semaines parfaites)")).toBeTruthy();
    expect(dialog.querySelector(".c-preview")?.textContent).toContain("500 pts");
    fireEvent.change(select, { target: { value: "75" } });
    expect(within(dialog).getByText("l'enfant paie 250 pts au lieu de 1000 (5 semaines parfaites)")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(update).toHaveBeenCalledWith("r1", expect.objectContaining({ costPoints: 1000, boostPercent: 75 })));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    // une part réglée ailleurs (40 %) reste proposée ; sans coup de pouce, l'aide explique à quoi il sert
    fireEvent.click(screen.getByText("Récompense r2").closest("button") as HTMLElement);
    const second = within(screen.getByRole("dialog")).getByLabelText(/Coup de pouce des parents/) as HTMLSelectElement;
    expect([...second.options].map((o) => o.value)).toEqual(["0", "25", "40", "50", "75"]);
    fireEvent.change(second, { target: { value: "0" } });
    expect(screen.getByText("facultatif : tu offres une partie d'un gros cadeau")).toBeTruthy();
    expect(screen.getByRole("dialog").querySelector(".c-preview")?.textContent).toContain("300 pts");
  });

  it("règle une limite d'achat sur une récompense", async () => {
    const update = vi.spyOn(api, "updateReward").mockResolvedValue({ reward: reward("r1") });
    const add = vi.spyOn(api, "addReward").mockResolvedValue({ reward: reward("n") });
    const ctx = makeCtx({ rewards: [reward("r1", { cooldownDays: 7 }), reward("r2", { cooldownDays: 3 }), reward("r3")] });
    render(<RewardsTab ctx={ctx} />);
    const tile = screen.getByText("Récompense r1").closest("button") as HTMLElement;
    expect(within(tile).getByText("1 fois par semaine")).toBeTruthy();
    expect((screen.getByText("Récompense r3").closest("button") as HTMLElement).textContent).not.toContain("fois");
    fireEvent.click(tile);
    let dialog = screen.getByRole("dialog", { name: "Modifier la récompense" });
    const select = within(dialog).getByLabelText(/Limite d'achat/) as HTMLSelectElement;
    expect(select.value).toBe("7");
    expect(LIMITS).toEqual([0, 1, 7, 14, 30]);
    expect([...select.options].map((o) => o.textContent)).toEqual(["Sans limite", "1 fois par jour", "1 fois par semaine", "1 fois toutes les 2 semaines", "1 fois par mois"]);
    expect(within(dialog).getByText("chaque enfant peut la prendre 1 fois par semaine")).toBeTruthy();
    fireEvent.change(select, { target: { value: "30" } });
    expect(within(dialog).getByText("chaque enfant peut la prendre 1 fois par mois")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(update).toHaveBeenCalledWith("r1", expect.objectContaining({ cooldownDays: 30 })));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    // une limite réglée ailleurs (3 jours) reste proposée ; sans limite, l'aide explique à quoi elle sert
    fireEvent.click(screen.getByText("Récompense r2").closest("button") as HTMLElement);
    const second = within(screen.getByRole("dialog")).getByLabelText(/Limite d'achat/) as HTMLSelectElement;
    expect([...second.options].map((o) => o.value)).toEqual(["0", "1", "3", "7", "14", "30"]);
    fireEvent.change(second, { target: { value: "0" } });
    expect(screen.getByText("facultatif : pour qu'un privilège reste rare")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Fermer" }));
    // une nouvelle récompense part sans limite
    fireEvent.click(screen.getByRole("button", { name: "Nouvelle récompense" }));
    dialog = screen.getByRole("dialog", { name: "Nouvelle récompense" });
    expect((within(dialog).getByLabelText(/Limite d'achat/) as HTMLSelectElement).value).toBe("0");
    fireEvent.change(within(dialog).getByLabelText("Nom"), { target: { value: "Dessert" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(add).toHaveBeenCalledWith(expect.objectContaining({ title: "Dessert", cooldownDays: 0 })));
  });

  it("conseille le parent quand une vitesse manque dans la boutique", () => {
    const ctx = makeCtx({ rewards: [reward("r1", { costPoints: 60 }), reward("r2", { costPoints: 300 })] });
    render(<RewardsTab ctx={ctx} />);
    expect(screen.getByRole("note").textContent).toBe("Il manque un petit plaisir à 21 pts ou moins, gagné en 3 jours : c'est lui qui garde la motivation au quotidien.");
    cleanup();
    const full = makeCtx({ rewards: [reward("r0", { costPoints: 15 }), reward("r1", { costPoints: 60 }), reward("r2", { costPoints: 300 })] });
    render(<RewardsTab ctx={full} />);
    expect(screen.queryByRole("note")).toBeNull();
    cleanup();
    render(<RewardsTab ctx={makeCtx({ rewards: [] })} />);
    expect(screen.queryByRole("note")).toBeNull();
  });

  it("les règles et la boutique parlent aussi de la journée", () => {
    const ctx = makeCtx({ family: dailyFamily, rewards: [reward("r1", { costPoints: 40 })] });
    render(<RulesTab ctx={ctx} />);
    expect(screen.getByText("Un appui = des points en moins pour la journée")).toBeTruthy();
    expect(screen.getByText("Rendent des points, sans dépasser 10 par jour")).toBeTruthy();
    cleanup();
    render(<RewardsTab ctx={ctx} />);
    expect(screen.getByText(/une journée parfaite = 10 pts/)).toBeTruthy();
    expect((screen.getByText("Récompense r1").closest("button") as HTMLElement).textContent).toContain("4 jours parfaits");
  });
});

describe("<ParentsSection>", () => {
  const show = (ctx = makeCtx()) => {
    render(<ParentsSection ctx={ctx} meId="p1" />);
    return ctx;
  };
  const rowOf = (name: string) => screen.getByText(name).closest("li") as HTMLElement;

  it("liste les parents : on ne peut ni se retirer ni se réinitialiser soi-même", () => {
    show();
    expect(within(rowOf("Papa")).getByText("Toi")).toBeTruthy();
    expect(within(rowOf("Papa")).queryByRole("button")).toBeNull();
    expect(within(rowOf("Maman")).getByText("maman@exemple.fr")).toBeTruthy();
    expect(within(rowOf("Maman")).queryByText("Toi")).toBeNull();
  });

  it("redonne un mot de passe provisoire à l'autre parent", async () => {
    const reset = vi.spyOn(api, "resetParentPassword").mockResolvedValueOnce({ ok: true }).mockRejectedValueOnce(new Error("non"));
    const ctx = show();
    const row = rowOf("Maman");
    fireEvent.click(within(row).getByRole("button", { name: "Réinitialiser le mot de passe" }));
    fireEvent.click(within(row).getByRole("button", { name: "Annuler" }));
    expect(within(row).queryByRole("button", { name: "Valider" })).toBeNull();
    fireEvent.click(within(row).getByRole("button", { name: "Réinitialiser le mot de passe" }));
    const input = within(row).getByLabelText("Nouveau mot de passe provisoire de Maman") as HTMLInputElement;
    expect(input.type).toBe("text");
    fireEvent.change(input, { target: { value: "x".repeat(MIN_PASSWORD - 1) } });
    expect((within(row).getByRole("button", { name: "Valider" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(input, { target: { value: "provisoire" } });
    fireEvent.click(within(row).getByRole("button", { name: "Valider" }));
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Nouveau mot de passe enregistré pour Maman"));
    expect(reset).toHaveBeenCalledWith("p2", "provisoire");
    fireEvent.click(within(row).getByRole("button", { name: "Réinitialiser le mot de passe" }));
    fireEvent.change(within(row).getByLabelText("Nouveau mot de passe provisoire de Maman"), { target: { value: "provisoire" } });
    fireEvent.click(within(row).getByRole("button", { name: "Valider" }));
    await waitFor(() => expect(ctx.fail).toHaveBeenCalled());
  });

  it("retire l'autre parent après confirmation", async () => {
    const remove = vi.spyOn(api, "removeParent").mockResolvedValueOnce({ ok: true }).mockRejectedValueOnce(new Error("non"));
    const ctx = show();
    window.confirm = vi.fn(() => false);
    fireEvent.click(within(rowOf("Maman")).getByRole("button", { name: "Retirer" }));
    expect(remove).not.toHaveBeenCalled();
    window.confirm = vi.fn(() => true);
    fireEvent.click(within(rowOf("Maman")).getByRole("button", { name: "Retirer" }));
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Maman n'a plus accès"));
    expect(remove).toHaveBeenCalledWith("p2");
    expect(ctx.reload).toHaveBeenCalled();
    fireEvent.click(within(rowOf("Maman")).getByRole("button", { name: "Retirer" }));
    await waitFor(() => expect(ctx.fail).toHaveBeenCalled());
  });

  it("change son propre mot de passe seulement si la confirmation est identique", async () => {
    const change = vi.spyOn(api, "changePassword").mockResolvedValueOnce({ ok: true }).mockRejectedValueOnce(new Error("non"));
    const ctx = show();
    const button = screen.getByRole("button", { name: "Changer mon mot de passe" }) as HTMLButtonElement;
    const fill = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
    fill("Mot de passe actuel", "ancien-secret");
    fill("Nouveau mot de passe", "nouveau-secret");
    fill("Confirmation", "nouveau-secrez");
    expect(screen.getByRole("alert").textContent).toBe("Les deux mots de passe ne sont pas identiques");
    expect(button.disabled).toBe(true);
    fill("Confirmation", "nouveau-secret");
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.click(button);
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Mot de passe changé"));
    expect(change).toHaveBeenCalledWith({ currentPassword: "ancien-secret", newPassword: "nouveau-secret" });
    expect((screen.getByLabelText("Mot de passe actuel") as HTMLInputElement).value).toBe("");
    fill("Mot de passe actuel", "ancien-secret");
    fill("Nouveau mot de passe", "nouveau-secret");
    fill("Confirmation", "nouveau-secret");
    fireEvent.click(button);
    await waitFor(() => expect(ctx.fail).toHaveBeenCalled());
  });
});

describe("méthode positive dans les réglages et les règles", () => {
  const positive: Family = { ...family, periodPoints: 10, settleDays: [0, 1, 2, 3, 4, 5, 6], settleHour: 20, positive: true, jokers: 3, jokerPrivilege: "" };

  it("bascule la famille en méthode positive avec ses jokers et son privilège", async () => {
    const update = vi.spyOn(api, "updateFamily").mockResolvedValue({ family, settled: 0 });
    const ctx = makeCtx({ family: { ...family, positive: false, jokers: 3, jokerPrivilege: "" } });
    render(<SettingsTab ctx={ctx} meId="p1" onLogout={() => undefined} />);
    expect(screen.getByRole("heading", { name: "La méthode" }).closest("section")?.className).toContain("card");
    expect(screen.getByLabelText(/Points donnés chaque semaine/)).toBeTruthy();
    expect(screen.getByText(/les points restants de la semaine vont dans la cagnotte/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Façon de compter les points/), { target: { value: "positive" } });
    expect(screen.getByLabelText(/Points à gagner chaque semaine/)).toBeTruthy();
    expect(screen.getByText(/les points gagnés de la semaine vont dans la cagnotte/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Jokers par semaine/), { target: { value: "2" } });
    fireEvent.change(screen.getByLabelText(/Privilège gardé/), { target: { value: "le film du samedi" } });
    expect(screen.getByText(/Une règle oubliée coûte un joker sur 2 ; tant qu'il en reste un, « le film du samedi » est gardé/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Réglages enregistrés"));
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ positive: true, jokers: 2, jokerPrivilege: "le film du samedi" }));
    fireEvent.change(screen.getByLabelText(/Façon de compter les points/), { target: { value: "classic" } });
    expect(screen.queryByLabelText(/Jokers par semaine/)).toBeNull();
  });

  it("parle de points gagnés dans l'aide des séries", () => {
    expect(streakHelp({ ...positive, streakBonus: 5 }, true)).toContain("au moins 8 points gagnés sur 10");
    expect(streakHelp({ ...positive, streakBonus: 0 }, true)).toContain("au moins 8 points gagnés sur 10");
    expect(streakHelp({ ...positive, positive: false, streakBonus: 5 }, true)).toContain("au moins 8 points gardés sur 10");
  });

  it("dans l'onglet Règles, une règle coûte un joker et les bonnes actions remplissent la journée", () => {
    const list = [behavior("r1", "rule", { points: 2 }), behavior("b1", "bonus", { points: 3 })];
    render(<RulesTab ctx={makeCtx({ family: positive, behaviors: list })} />);
    expect(screen.getByText("Un appui = un joker en moins, jamais de point retiré")).toBeTruthy();
    expect(screen.getByText("Font gagner les points de la journée, jusqu'à 10 par jour")).toBeTruthy();
    expect(screen.getByText("−1 joker").className).toBe("pill red");
    expect(screen.getByText("+3 pts")).toBeTruthy();
    expect(screen.getByRole("note").textContent).toContain("tes bonnes actions n'en rapportent que 3");
    fireEvent.click(screen.getByRole("button", { name: "Modifier Comportement r1" }));
    expect(within(screen.getByRole("dialog", { name: "Règle" })).getByText("en méthode positive, cette règle coûte un joker et ne retire aucun point")).toBeTruthy();
    cleanup();
    render(<RulesTab ctx={makeCtx({ family: { ...positive, jokers: 0 }, behaviors: [behavior("r1", "rule"), behavior("b1", "bonus", { points: 10 })] })} />);
    expect(screen.getByText("noté").className).toBe("pill red");
    expect(screen.queryByRole("note")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Modifier Comportement b1" }));
    expect(screen.queryByText(/cette règle coûte un joker/)).toBeNull();
  });

  it("en méthode classique, l'onglet Règles ne change pas", () => {
    render(<RulesTab ctx={makeCtx({ family: { ...family, positive: false, jokers: 3, jokerPrivilege: "" }, behaviors: [behavior("r1", "rule")] })} />);
    expect(screen.getByText("Un appui = des points en moins pour la semaine")).toBeTruthy();
    expect(screen.getByText("−1 pt")).toBeTruthy();
    expect(screen.queryByRole("note")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Modifier Comportement r1" }));
    expect(screen.queryByText(/cette règle coûte un joker/)).toBeNull();
  });
});

describe("validation de nuit et missions comptées toutes seules dans les réglages", () => {
  const daily: Family = { ...family, periodPoints: 10, settleDays: [0, 1, 2, 3, 4, 5, 6], settleHour: 21, positive: false, jokers: 3, jokerPrivilege: "", autoClaims: false };

  it("passe la validation à 1 h du matin et compte les missions toutes seules", async () => {
    const update = vi.spyOn(api, "updateFamily").mockResolvedValue({ family: daily, settled: 0 });
    const ctx = makeCtx({ family: daily });
    render(<SettingsTab ctx={ctx} meId="p1" onLogout={() => undefined} />);
    expect(screen.getByText(/Chaque soir à 21 h, les points restants vont dans la cagnotte tout seuls, sans rien valider\./)).toBeTruthy();
    expect(screen.getByText(/changer l'heure s'applique dès la journée en cours/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Heure de la validation automatique"), { target: { value: "1" } });
    expect(screen.getByText(/Chaque nuit à 1 h, les points restants vont dans la cagnotte tout seuls.*toute la soirée compte/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Missions cochées par l'enfant/), { target: { value: "auto" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Réglages enregistrés"));
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ settleHour: 1, settleDays: [0, 1, 2, 3, 4, 5, 6], autoClaims: true }));
  });
});
