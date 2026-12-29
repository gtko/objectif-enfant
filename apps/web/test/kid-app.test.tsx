import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import confetti from "canvas-confetti";
import { api, ApiError } from "../src/data/api";
import type { Child, Family, KidHome, PointEvent, Reward } from "../src/data/types";
import { beaconPower, KidApp, sortWishes, weekMood, wishStatus } from "../src/pages/KidApp";

vi.mock("canvas-confetti", () => ({ default: vi.fn() }));

const family: Family = { id: "f", name: "Martin", timezone: "Europe/Paris", periodPoints: 50, centsPerPoint: 5, currency: "EUR", settleDays: [5], settleHour: 18, interestPercent: 0, streakBonus: 0 };
const reward = (id: string, costPoints: number, extra: Partial<Reward> = {}): Reward => ({
  id, title: `Récompense ${id}`, description: null, emoji: "i:rw-gift", imageUrl: null, imageKey: null, costPoints, boostPercent: 0, cooldownDays: 0, realCents: null, active: true, sort: 0, ...extra,
});
const event = (id: string, delta: number, extra: Partial<PointEvent> = {}): PointEvent => ({
  id, kind: delta < 0 ? "penalty" : "bonus", label: `Événement ${id}`, emoji: "i:bh-shout", delta, note: null, weekId: "w1", createdAt: Date.now() - 3_600_000, undone: false, ...extra,
});
const child = (extra: Partial<Child> = {}): Child => ({
  id: "c1", name: "Léo", emoji: "🦊", color: "#ff8a3d", avatarUrl: null, wallet: 60, targetRewardId: null, onDemand: false, progress: { xp: 0, perfectPeriods: 0, hearts: 0, streaks: 0 },
  week: { id: "w1", startAt: 0, endAt: Date.now() + 2 * 86_400_000, max: 50, score: 49, paused: false }, lastWeek: { points: 40, max: 50, endAt: 0 }, ...extra,
});
const home = (extra: Partial<KidHome> = {}): KidHome => ({
  family, child: child(), redemptions: [], streak: null, missions: [], pot: null,
  rewards: [reward("a", 40), reward("b", 200, { description: "Une belle sortie", imageUrl: "/files/x.png" })],
  events: [event("e1", -1), event("e2", 1, { label: "Aide à la maison" }), event("old", 5, { weekId: "w0" })],
  ...extra,
});

beforeEach(() => {
  localStorage.clear();
  vi.mocked(confetti).mockClear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const mount = async (data: KidHome) => {
  vi.spyOn(api, "kid").mockResolvedValue(data);
  const onLogout = vi.fn();
  render(<KidApp onLogout={onLogout} />);
  await screen.findByRole("heading", { name: "Léo !" });
  fireEvent.click(screen.getByRole("button", { name: "Moi" }));
  return onLogout;
};

const dailyFamily: Family = { ...family, periodPoints: 10, settleDays: [0, 1, 2, 3, 4, 5, 6], settleHour: 20 };

describe("weekMood / sortWishes", () => {
  it("parle de journée quand les points se gagnent chaque jour", () => {
    expect(weekMood(9, 10, "journée").text).toBe("Super journée, continue !");
    expect(weekMood(6, 10, "journée").text).toBe("Pas mal ! Encore un effort et ce sera une belle journée.");
    expect(weekMood(2, 10, "journée").text).toBe("Journée difficile… Tu peux encore te rattraper !");
    expect(weekMood(45, 50).text).toBe("Super semaine, continue !");
  });
  it("choisit la pose de Pépite selon le score", () => {
    expect(weekMood(45, 50).pose).toBe("cheer");
    expect(weekMood(30, 50).pose).toBe("wave");
    expect(weekMood(10, 50).pose).toBe("sad");
    expect(weekMood(0, 0).pose).toBe("sad");
  });
  it("met l'objectif en tête", () => {
    expect(sortWishes([reward("a", 1), reward("b", 2)], "b").map((r) => r.id)).toEqual(["b", "a"]);
    expect(sortWishes([reward("a", 1), reward("b", 2)], null).map((r) => r.id)).toEqual(["a", "b"]);
  });
});

describe("wishStatus", () => {
  const NOW = Date.UTC(2026, 11, 10, 18, 0);
  it("dit si l'envie est déjà prise, achetable ou encore trop chère", () => {
    expect(wishStatus(40, 60, null, NOW)).toEqual({ ok: true, text: "Je peux l'avoir !" });
    expect(wishStatus(40, 40, null)).toEqual({ ok: true, text: "Je peux l'avoir !" });
    expect(wishStatus(40, 25, null, NOW)).toEqual({ ok: false, text: "Encore 15 pts" });
    expect(wishStatus(40, 60, NOW + 3 * 86_400_000, NOW)).toEqual({ ok: false, text: "Déjà pris ! Reviens dans 3 jours" });
    expect(wishStatus(40, 10, NOW + 2 * 3_600_000, NOW)).toEqual({ ok: false, text: "Déjà pris ! Reviens dans 2 heures et 0 min" });
  });
});

describe("<KidApp>", () => {
  it("montre Pépite qui dort pendant le chargement", () => {
    vi.spyOn(api, "kid").mockReturnValue(new Promise(() => undefined));
    render(<KidApp onLogout={() => undefined} />);
    expect(screen.getByRole("status", { name: "Chargement" })).toBeTruthy();
  });

  it("affiche l'en-tête, l'anneau de la semaine, les envies et la semaine", async () => {
    await mount(home());
    expect(screen.getByLabelText("49 sur 50")).toBeTruthy();
    expect(document.querySelector(".big-number")?.textContent).toBe("49");
    expect(screen.getByLabelText("Ma cagnotte : 60 points")).toBeTruthy();
    expect(screen.getByText("Super semaine, continue !").tagName).toBe("P");
    expect(screen.getByText("Je peux l'avoir !")).toBeTruthy();
    expect(screen.getByText("Encore 140 pts")).toBeTruthy();
    expect(screen.getByText("Aide à la maison")).toBeTruthy();
    expect(screen.queryByText("Événement old")).toBeNull();
    expect(screen.getByText(/La semaine dernière/).textContent).toContain("40");
    expect(screen.getByRole("navigation", { name: "Navigation enfant" })).toBeTruthy();
  });

  it("fête les nouveaux points de la cagnotte", async () => {
    localStorage.setItem("oe.kid.seenWallet", "10");
    await mount(home());
    expect(confetti).toHaveBeenCalled();
    expect(screen.getByRole("status").textContent).toContain("+50 points dans ta cagnotte !");
  });

  it("annonce un coup de cœur des parents avec sa raison", async () => {
    localStorage.setItem("oe.kid.seenWallet", "157");
    const heart = { id: "h1", kind: "adjust", label: "Coup de cœur : a aidé sa sœur", emoji: "i:bh-heart", delta: 3, note: null, weekId: null, createdAt: Date.now(), undone: false };
    const base = home();
    await mount({ ...base, child: child({ wallet: 160 }), events: [heart, ...base.events] });
    expect(confetti).toHaveBeenCalled();
    expect(screen.getByRole("status").textContent).toContain("Coup de cœur : a aidé sa sœur ! +3 points surprise dans ta cagnotte");
  });

  it("bloque une récompense limitée déjà prise, et la rend à la fin du délai", async () => {
    const film = reward("film", 40, { title: "Soirée film", cooldownDays: 7 });
    const bought = (daysAgo: number, status: "pending" | "cancelled" = "pending") =>
      ({ id: `r${daysAgo}`, childId: "c1", rewardId: "film", title: "Soirée film", emoji: "🍿", costPoints: 40, status, createdAt: Date.now() - daysAgo * 86_400_000 });
    await mount(home({ rewards: [film, reward("b", 30)], redemptions: [bought(2)] }));
    const card = screen.getByText("Soirée film").closest("button") as HTMLElement;
    expect(card.className).toContain("locked");
    expect(card.className).not.toContain(" ok");
    expect(within(card).getByText("1 fois par semaine")).toBeTruthy();
    expect(within(card).getByText("Déjà pris ! Reviens dans 5 jours")).toBeTruthy();
    expect((screen.getByText("Récompense b").closest("button") as HTMLElement).className).toContain(" ok");
    fireEvent.click(card);
    const dialog = within(screen.getByRole("dialog", { name: "Soirée film" }));
    expect(dialog.getByText("À prendre").parentElement?.textContent).toContain("1 fois par semaine");
    expect(dialog.getByText("Tu l'as déjà pris ! Tu pourras le reprendre dans 5 jours.")).toBeTruthy();
    expect(dialog.queryByRole("button", { name: "Je l'achète !" })).toBeNull();
    expect(dialog.getByRole("button", { name: "C'est mon objectif" })).toBeTruthy();
    cleanup();
    // délai passé, ou achat annulé : elle se reprend
    await mount(home({ rewards: [film], redemptions: [bought(8), bought(1, "cancelled")] }));
    const free = screen.getByText("Soirée film").closest("button") as HTMLElement;
    expect(free.className).not.toContain("locked");
    expect(within(free).getByText("Je peux l'avoir !")).toBeTruthy();
    fireEvent.click(free);
    expect(screen.getByRole("button", { name: "Je l'achète !" })).toBeTruthy();
    expect(screen.getByText("À prendre")).toBeTruthy();
  });

  it("achète une récompense depuis la modale illustrée", async () => {
    await mount(home());
    const buy = vi.spyOn(api, "buy").mockResolvedValue({ child: child() });
    vi.mocked(api.kid).mockResolvedValue(home({ child: child({ wallet: 20 }) }));
    fireEvent.click(screen.getByText("Récompense a"));
    const dialog = screen.getByRole("dialog", { name: "Récompense a" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Je l'achète !" }));
    await waitFor(() => expect(buy).toHaveBeenCalledWith("a"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(confetti).toHaveBeenCalled();
    expect(screen.getByRole("status").textContent).toContain("Récompense a : c'est acheté !");
  });

  it("affiche l'erreur de l'API, ou « Oups », si l'achat échoue", async () => {
    await mount(home());
    const buy = vi.spyOn(api, "buy").mockRejectedValueOnce(new ApiError(400, "Pas assez de points"));
    fireEvent.click(screen.getByText("Récompense a"));
    fireEvent.click(screen.getByRole("button", { name: "Je l'achète !" }));
    expect(await screen.findByText("Pas assez de points")).toBeTruthy();
    buy.mockRejectedValueOnce(new Error("réseau"));
    fireEvent.click(screen.getByRole("button", { name: "Je l'achète !" }));
    expect(await screen.findByText("Oups")).toBeTruthy();
  });

  it("dit ce qu'il manque et permet de viser un objectif", async () => {
    await mount(home());
    const target = vi.spyOn(api, "setTarget").mockResolvedValue({ ok: true });
    fireEvent.click(screen.getByText("Récompense b"));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText(/Il te manque 140 points/)).toBeTruthy();
    expect(within(dialog).getByText("Une belle sortie")).toBeTruthy();
    expect(dialog.querySelector("img.k-photo")?.getAttribute("src")).toContain("/files/x.png");
    fireEvent.click(within(dialog).getByRole("button", { name: "Fermer" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByText("Récompense b"));
    fireEvent.click(screen.getByRole("button", { name: "C'est mon objectif" }));
    await waitFor(() => expect(target).toHaveBeenCalledWith("b"));
  });

  it("retire l'objectif déjà choisi et le montre en tête", async () => {
    await mount(home({ child: child({ targetRewardId: "b" }) }));
    const flag = screen.getByText("Mon objectif");
    expect(flag.closest("button")?.textContent).toContain("Récompense b");
    const target = vi.spyOn(api, "setTarget").mockResolvedValue({ ok: true });
    fireEvent.click(screen.getByText("Récompense b"));
    fireEvent.click(screen.getByRole("button", { name: "Ce n'est plus mon objectif" }));
    await waitFor(() => expect(target).toHaveBeenCalledWith(null));
  });

  it("épingle l'objectif sous la planète avec sa tirelire, et le retire des envies", async () => {
    await mount(home({ child: child({ targetRewardId: "b" }) }));
    const goal = screen.getByRole("button", { name: "Mon objectif : Récompense b" });
    expect(goal.textContent).toContain("60 / 200 pts");
    expect(goal.textContent).toContain("encore 140 pts, environ 3 semaines");
    expect((goal.querySelector(".bar > span") as HTMLElement).style.width).toBe("30%");
    // juste après la planète de l'enfant, avant tout le reste
    expect(document.querySelector(".k-home")?.children[1]).toBe(goal);
    expect(within(screen.getByRole("region", { name: "Mes envies" })).queryByText("Récompense b")).toBeNull();
    fireEvent.click(goal);
    expect(screen.getByRole("dialog", { name: "Récompense b" })).toBeTruthy();
    cleanup();
    // objectif atteint : la tirelire est pleine
    await mount(home({ child: child({ targetRewardId: "a", wallet: 75 }) }));
    const done = screen.getByRole("button", { name: "Mon objectif : Récompense a" });
    expect(done.textContent).toContain("40 / 40 pts");
    expect(done.textContent).toContain("Ça y est, tu peux l'avoir !");
  });

  it("invite à choisir un objectif quand il n'y en a pas", async () => {
    await mount(home());
    const invite = screen.getByRole("button", { name: /Choisis ton objectif/ });
    expect(invite.className).toContain("empty");
    fireEvent.click(invite);
    expect(screen.getByRole("heading", { name: "La boutique" })).toBeTruthy();
    cleanup();
    await mount(home({ rewards: [] }));
    expect(screen.queryByRole("button", { name: /Choisis ton objectif/ })).toBeNull();
  });

  it("range la boutique en trois vitesses, l'objectif en tête de sa vitesse", async () => {
    const shop = [reward("bonbon", 10), reward("film", 40), reward("jeu", 60), reward("robux", 200), reward("velo", 500)];
    await mount(home({ rewards: shop, child: child({ targetRewardId: "jeu" }) }));
    fireEvent.click(screen.getByRole("button", { name: "Boutique" }));
    const titles = (name: string) => [...within(screen.getByRole("group", { name })).getAllByRole("button")].map((b) => b.querySelector(".k-wish-title")?.textContent);
    expect(titles("Petits plaisirs")).toEqual(["Récompense bonbon"]);
    expect(titles("Ça vaut le coup d'attendre")).toEqual(["Récompense jeu", "Récompense film"]);
    expect(titles("Mes grands projets")).toEqual(["Récompense robux", "Récompense velo"]);
    expect(screen.getByRole("heading", { name: /Petits plaisirs/ }).textContent).toContain("en 1 à 3 jours");
    expect(screen.getByRole("heading", { name: /Mes grands projets/ }).textContent).toContain("plus de 2 semaines");
    expect(within(screen.getByRole("group", { name: "Ça vaut le coup d'attendre" })).getByText("Mon objectif")).toBeTruthy();
    cleanup();
    // une vitesse vide n'apparaît pas ; boutique vide : message habituel
    await mount(home({ rewards: [reward("robux", 200)] }));
    fireEvent.click(screen.getByRole("button", { name: "Boutique" }));
    expect(screen.queryByRole("group", { name: "Petits plaisirs" })).toBeNull();
    expect(screen.getByRole("group", { name: "Mes grands projets" })).toBeTruthy();
    cleanup();
    await mount(home({ rewards: [] }));
    fireEvent.click(screen.getByRole("button", { name: "Boutique" }));
    expect(screen.getByRole("heading", { name: "La boutique" })).toBeTruthy();
    expect(screen.getAllByRole("heading", { name: "Pas encore de récompense" }).length).toBeGreaterThan(0);
  });

  it("montre la série de la semaine quand la famille a réglé un bonus", async () => {
    await mount(home({ family: dailyFamily, streak: { bonus: 10, days: [true, false, true], alive: true } }));
    const card = screen.getByRole("region", { name: "Ma série de la semaine" });
    expect(card.className).not.toContain("lost");
    const dots = within(card).getByRole("list", { name: "2 bonnes journées sur 3" });
    expect([...dots.children].map((li) => li.className)).toEqual(["ok", "ko", "ok"]);
    expect(within(card).getByText("2 bonnes journées cette semaine. Garde le rythme : 10 points bonus dimanche à 20 h !")).toBeTruthy();
    cleanup();
    await mount(home({ family: dailyFamily, streak: { bonus: 10, days: [false, false, false], alive: false } }));
    const lost = screen.getByRole("region", { name: "Ma série de la semaine" });
    expect(lost.className).toContain("lost");
    expect(within(lost).getByText(/Série manquée cette semaine/)).toBeTruthy();
    cleanup();
    await mount(home({ family: dailyFamily, streak: null }));
    expect(screen.queryByRole("region", { name: "Ma série de la semaine" })).toBeNull();
  });

  it("passe de l'onglet Moi à la boutique puis à l'histoire", async () => {
    const many = ["a", "b", "c", "d", "e"].map((id, i) => reward(id, 10 * (i + 1)));
    const onLogout = await mount(home({ rewards: many }));
    expect(screen.queryByText("Récompense e")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Voir toute la boutique" }));
    expect(screen.getByRole("heading", { name: "La boutique" })).toBeTruthy();
    expect(screen.getByText("Récompense e")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Boutique" }).getAttribute("aria-current")).toBe("page");
    fireEvent.click(screen.getByRole("button", { name: "Histoire" }));
    expect(screen.getByRole("heading", { name: "Mon histoire" })).toBeTruthy();
    expect(screen.getByText("Événement old")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Déconnecter cette tablette" }));
    expect(onLogout).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Moi" }));
    expect(screen.getByRole("heading", { name: "Mes envies" })).toBeTruthy();
  });

  it("adapte Pépite au score et gère semaine absente et listes vides", async () => {
    await mount(home({ child: child({ week: { id: "w1", startAt: 0, endAt: 0, max: 50, score: 30, paused: false } }) }));
    expect(screen.getByText(/Pas mal/)).toBeTruthy();
    cleanup();
    await mount(home({ child: child({ week: { id: "w1", startAt: 0, endAt: 0, max: 50, score: 5, paused: false } }) }));
    expect(screen.getByText(/Semaine difficile/)).toBeTruthy();
    cleanup();
    await mount(home({ child: child({ week: null, lastWeek: null }), rewards: [], events: [] }));
    expect(screen.getByText(/Ta semaine commence bientôt/)).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Pas encore de récompense" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Rien pour l'instant" })).toBeTruthy();
    expect(screen.queryByText(/La semaine dernière/)).toBeNull();
  });

  it("au rythme d'un jour : anneau sur 10, « aujourd'hui », attente en jours", async () => {
    const today = { id: "w1", startAt: 0, endAt: Date.now() + 3_600_000, max: 10, score: 9, paused: false };
    await mount(home({ family: dailyFamily, child: child({ week: today, lastWeek: { points: 8, max: 10, endAt: 0 } }) }));
    expect(screen.getByLabelText("9 sur 10")).toBeTruthy();
    expect(screen.getByText("Super journée, continue !")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Aujourd'hui" })).toBeTruthy();
    expect(screen.getByText(/La dernière fois/).textContent).toContain("8");
    fireEvent.click(screen.getByText("Récompense b"));
    expect(within(screen.getByRole("dialog")).getByText(/Il te manque 140 points : environ 14 jours sans bêtise/)).toBeTruthy();
    cleanup();
    await mount(home({ family: dailyFamily, child: child({ week: null }) }));
    expect(screen.getByText(/Ta journée commence bientôt/)).toBeTruthy();
  });

  it("avec un coup de pouce des parents, l'enfant voit et paie sa part", async () => {
    await mount(home({ rewards: [reward("c", 100, { boostPercent: 50 }), reward("d", 400, { boostPercent: 25 })] }));
    const card = screen.getByText("Récompense c").closest("button") as HTMLElement;
    expect(within(card).getByText("50 pts")).toBeTruthy();
    expect(within(card).getByText("Coup de pouce −50 %")).toBeTruthy();
    expect(within(card).getByText("Je peux l'avoir !")).toBeTruthy();
    expect(within(screen.getByText("Récompense d").closest("button") as HTMLElement).getByText("Encore 240 pts")).toBeTruthy();
    fireEvent.click(screen.getByText("Récompense d"));
    let dialog = screen.getByRole("dialog", { name: "Récompense d" });
    expect(within(dialog).getByText("Prix normal").parentElement?.textContent).toBe("Prix normal400 pts");
    expect(within(dialog).getByText("Coup de pouce de tes parents").parentElement?.textContent).toBe("Coup de pouce de tes parents−100 pts");
    expect(within(dialog).getByText("Ton prix").parentElement?.textContent).toBe("Ton prix300 pts");
    expect(within(dialog).getByText(/Il te manque 240 points : environ 5 semaines sans bêtise/)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Fermer" }));
    const buy = vi.spyOn(api, "buy").mockResolvedValue({ child: child({ wallet: 10 }) });
    vi.mocked(api.kid).mockResolvedValue(home({ child: child({ wallet: 10 }) }));
    fireEvent.click(screen.getByText("Récompense c"));
    dialog = screen.getByRole("dialog", { name: "Récompense c" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Je l'achète !" }));
    await waitFor(() => expect(buy).toHaveBeenCalledWith("c"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    // la cagnotte attendue après l'achat est 60 − 50 : pas de fausse fête « + points » au rechargement
    expect(localStorage.getItem("oe.kid.seenWallet")).toBe("10");
  });

  it("sans coup de pouce, la modale n'affiche qu'un prix", async () => {
    await mount(home());
    fireEvent.click(screen.getByText("Récompense a"));
    const dialog = screen.getByRole("dialog", { name: "Récompense a" });
    expect(within(dialog).getByText("Prix").parentElement?.textContent).toBe("Prix40 pts");
    expect(within(dialog).queryByText("Prix normal")).toBeNull();
    expect(screen.queryByText(/Coup de pouce/)).toBeNull();
    expect(document.querySelector(".k-tip")).toBeNull();
  });

  it("encourage à épargner quand la famille a activé les intérêts", async () => {
    await mount(home({ family: { ...family, interestPercent: 5 } }));
    expect(document.querySelector(".k-tip")?.textContent).toBe("Si tu n'achètes rien d'ici vendredi à 18 h, ta cagnotte gagne au moins 3 points d'intérêts.");
  });

  it("dit à l'enfant que sa journée est en pause quand il n'est pas à la maison", async () => {
    const pausedDay = { id: "w1", startAt: 0, endAt: Date.now() + 3_600_000, max: 0, score: 0, paused: true };
    await mount(home({ family: dailyFamily, child: child({ week: pausedDay, onDemand: true }) }));
    expect(screen.getByText("Ta journée est en pause : pas de points à gagner pour l'instant. Ta cagnotte t'attend !")).toBeTruthy();
    expect(screen.queryByLabelText(/sur 0/)).toBeNull();
    expect(screen.getByLabelText("Ma cagnotte : 60 points")).toBeTruthy();
  });

  it("garde l'écran de chargement si l'API échoue", async () => {
    const kid = vi.spyOn(api, "kid").mockRejectedValue(new Error("hors ligne"));
    render(<KidApp onLogout={() => undefined} />);
    await waitFor(() => expect(kid).toHaveBeenCalled());
    expect(screen.getByRole("status", { name: "Chargement" })).toBeTruthy();
  });
});

describe("<KidApp> en méthode positive", () => {
  const positive: Family = { ...dailyFamily, positive: true, jokers: 3, jokerPrivilege: "l'histoire du soir" };
  const week = (score: number, left: number) => ({ id: "w1", startAt: 0, endAt: Date.now() + 3_600_000, max: 10, score, paused: false, jokers: { total: 3, left } });

  it("part de zéro avec tous ses jokers, sans un mot de reproche", async () => {
    await mount(home({ family: positive, child: child({ week: week(0, 3), lastWeek: null }), events: [] }));
    expect(screen.getByLabelText("0 sur 10")).toBeTruthy();
    expect(screen.getByText("Une nouvelle journée commence : à toi de jouer !")).toBeTruthy();
    const jokers = screen.getByRole("region", { name: "Mes jokers" });
    expect(jokers.querySelectorAll("li.on")).toHaveLength(3);
    expect(within(jokers).getByText("Tu as tes 3 jokers. Garde-en au moins un pour « l'histoire du soir ».")).toBeTruthy();
    expect(screen.getByText("Tes bonnes actions s'afficheront ici : à toi de jouer !")).toBeTruthy();
    expect(screen.queryByText(/perdu/)).toBeNull();
  });

  it("montre les points gagnés et le joker que coûte une règle oubliée", async () => {
    const events = [event("b", 2, { label: "Mettre la table" }), event("j", 0, { kind: "penalty", label: "Cris" })];
    await mount(home({ family: positive, child: child({ week: week(2, 2) }), events }));
    expect(screen.getByText("C'est bien parti ! Chaque bonne action te fait gagner des points.")).toBeTruthy();
    expect(screen.getByRole("list", { name: "2 sur 3" })).toBeTruthy();
    const row = screen.getByText("Cris").closest("li") as HTMLElement;
    expect(within(row).getByText("−1 joker").className).toBe("joker");
    expect(within(screen.getByText("Mettre la table").closest("li") as HTMLElement).getByText("+2").className).toBe("plus");
    fireEvent.click(screen.getByRole("button", { name: /Histoire/ }));
    expect(screen.getByText("−1 joker")).toBeTruthy();
  });

  it("ne montre pas de jokers en méthode classique", async () => {
    await mount(home());
    expect(screen.queryByRole("region", { name: "Mes jokers" })).toBeNull();
    expect(screen.getByText("-1").className).toBe("minus");
  });
});

describe("<KidApp> : missions comptées toutes seules au bilan", () => {
  const mission = { id: "m1", title: "Mettre la table", emoji: "i:bh-hands", points: 1, claimId: null, status: null };
  it("cocher une mission annonce le bilan, pas la validation d'un parent", async () => {
    const auto: Family = { ...dailyFamily, autoClaims: true };
    await mount(home({ family: auto, missions: [mission] }));
    const claimMission = vi.spyOn(api, "claimMission").mockResolvedValue({ claim: { id: "k1" } });
    expect(screen.getByText("Coche ce que tu as fait : tes points seront comptés au bilan.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Mettre la table/ }));
    expect(await screen.findByText("C'est noté ! Tes points seront comptés au bilan.")).toBeTruthy();
    expect(claimMission).toHaveBeenCalledWith("m1");
  });
  it("sans le réglage, la tablette parle toujours de papa ou maman", async () => {
    await mount(home({ family: { ...dailyFamily, autoClaims: false }, missions: [mission] }));
    vi.spyOn(api, "claimMission").mockResolvedValue({ claim: { id: "k1" } });
    fireEvent.click(screen.getByRole("button", { name: /Mettre la table/ }));
    expect(await screen.findByText("C'est noté ! Papa ou maman valide avec toi ce soir.")).toBeTruthy();
  });
});

describe("beaconPower", () => {
  it("suit la part des points de la période", () => {
    expect(beaconPower(null)).toBe(0);
    expect(beaconPower({ score: 5, max: 10 } as never)).toBe(0.5);
    expect(beaconPower({ score: 0, max: 0 } as never)).toBe(0);
  });
});
