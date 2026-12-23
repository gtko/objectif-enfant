import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import confetti from "canvas-confetti";
import { api, ApiError } from "../src/data/api";
import type { Child, Family, KidHome, Pot } from "../src/data/types";
import { KidApp } from "../src/pages/KidApp";
import { givenText, KidPot, potNews } from "../src/pages/KidPot";

vi.mock("canvas-confetti", () => ({ default: vi.fn() }));

const pot = (over: Partial<Pot> = {}): Pot => ({
  id: "p1", title: "Sortie au parc", emoji: "i:rw-park", target: 100, saved: 40, teamBonus: 0, teamPoints: 0, status: "active", shares: [], ...over,
});
const family: Family = { id: "f", name: "Martin", timezone: "Europe/Paris", periodPoints: 10, centsPerPoint: 5, currency: "EUR", settleDays: [0, 1, 2, 3, 4, 5, 6], settleHour: 20, interestPercent: 0, streakBonus: 0 };
const child = (extra: Partial<Child> = {}): Child => ({
  id: "c1", name: "Léo", emoji: "🦊", color: "#ff8a3d", avatarUrl: null, wallet: 12, targetRewardId: null, onDemand: false, progress: { xp: 0, perfectPeriods: 0, hearts: 0, streaks: 0 },
  week: { id: "w1", startAt: 0, endAt: Date.now() + 3_600_000, max: 10, score: 8, paused: false }, lastWeek: null, ...extra,
});
const home = (p: Pot | null, extra: Partial<KidHome> = {}): KidHome => ({ family, child: child(), redemptions: [], rewards: [], events: [], streak: null, missions: [], pot: p, ...extra });

beforeEach(() => {
  localStorage.clear();
  vi.mocked(confetti).mockClear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("potNews / givenText", () => {
  it("annonce l'objectif atteint ou le bonus d'équipe, seulement pour le même projet", () => {
    expect(potNews(pot(), pot({ saved: 100, status: "reached" }))).toBe("La cagnotte de la famille est pleine : Sortie au parc !");
    expect(potNews(pot({ teamPoints: 2 }), pot({ teamPoints: 4, saved: 42 }))).toBe("Bravo l'équipe ! +2 points dans la cagnotte de la famille.");
    expect(potNews(pot({ teamPoints: 2 }), pot({ teamPoints: 3 }))).toBe("Bravo l'équipe ! +1 point dans la cagnotte de la famille.");
    expect(potNews(pot(), pot({ saved: 60 }))).toBeNull();
    expect(potNews(pot({ status: "reached" }), pot({ status: "reached" }))).toBeNull();
    expect(potNews(null, pot({ status: "reached" }))).toBeNull();
    expect(potNews(pot(), null)).toBeNull();
    expect(potNews(pot({ id: "old" }), pot({ status: "reached", teamPoints: 9 }))).toBeNull();
  });
  it("remercie, ou fête la cagnotte pleine", () => {
    expect(givenText(5, pot())).toBe("Merci ! +5 points dans la cagnotte de la famille.");
    expect(givenText(1, null)).toBe("Merci ! +1 point dans la cagnotte de la famille.");
    expect(givenText(5, pot({ status: "reached" }))).toBe("La cagnotte de la famille est pleine, bravo à tous !");
  });
});

describe("<KidPot>", () => {
  const noop = () => Promise.resolve();

  it("ne montre rien sans projet de famille", () => {
    const { container } = render(<KidPot pot={null} child={child()} period="journée" onGive={noop} />);
    expect(container.innerHTML).toBe("");
  });

  it("montre la jauge, la part de l'enfant et le bonus d'équipe", () => {
    const shared = pot({ teamBonus: 2, shares: [{ childId: "c2", name: "Mia", points: 30 }, { childId: "c1", name: "Léo", points: 1 }] });
    render(<KidPot pot={shared} child={child()} period="journée" onGive={noop} />);
    const card = within(screen.getByRole("region", { name: "La cagnotte de la famille" }));
    expect(card.getByText("Sortie au parc")).toBeTruthy();
    expect(card.getByText(/Encore 60 points et c'est gagné !/)).toBeTruthy();
    expect(card.getByText("Tu as mis 1 point.")).toBeTruthy();
    expect(card.getByText("Bonus d'équipe : +2 points chaque journée réussie par tous les enfants.")).toBeTruthy();
    expect((card.getByRole("button", { name: "Je participe" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("invite à gagner des points quand la cagnotte de l'enfant est vide", () => {
    render(<KidPot pot={pot()} child={child({ wallet: 0 })} period="journée" onGive={noop} />);
    expect((screen.getByRole("button", { name: "Gagne des points pour participer" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByText(/Tu as mis/)).toBeNull();
    expect(screen.queryByText(/Bonus d'équipe/)).toBeNull();
  });

  it("pleine : fête l'objectif et ne propose plus de participer", () => {
    render(<KidPot pot={pot({ saved: 100, status: "reached", teamBonus: 2 })} child={child()} period="journée" onGive={noop} />);
    const card = screen.getByRole("region", { name: "La cagnotte de la famille" });
    expect(card.className).toContain("full");
    expect(card.textContent).toContain("Objectif atteint, bravo à tous !");
    expect(within(card).queryByRole("button")).toBeNull();
    expect(card.textContent).not.toContain("Bonus d'équipe");
  });

  it("choisit un montant parmi ce qu'il peut donner et verse", async () => {
    const onGive = vi.fn().mockResolvedValue(undefined);
    render(<KidPot pot={pot({ saved: 93 })} child={child()} period="journée" onGive={onGive} />);
    fireEvent.click(screen.getByRole("button", { name: "Je participe" }));
    const dlg = within(screen.getByRole("dialog", { name: "Je participe : Sortie au parc" }));
    expect(dlg.getByText("12 pts")).toBeTruthy();
    expect(dlg.getByText("7 pts")).toBeTruthy();
    const amounts = within(dlg.getByRole("group", { name: "Combien de points" })).getAllByRole("button");
    expect(amounts.map((b) => b.textContent)).toEqual(["1", "5", "7"]);
    expect(amounts.map((b) => b.getAttribute("aria-pressed"))).toEqual(["true", "false", "false"]);
    expect(dlg.getByRole("button", { name: "Je mets 1 point" })).toBeTruthy();
    fireEvent.click(amounts[1] as HTMLElement);
    expect(amounts.map((b) => b.getAttribute("aria-pressed"))).toEqual(["false", "true", "false"]);
    fireEvent.click(dlg.getByRole("button", { name: "Je mets 5 points" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(onGive).toHaveBeenCalledWith(5);
  });
});

describe("<KidApp> cagnotte de la famille", () => {
  const mount = async (data: KidHome) => {
    const kid = vi.spyOn(api, "kid").mockResolvedValue(data);
    render(<KidApp onLogout={() => undefined} />);
    await screen.findByRole("heading", { name: "Léo !" });
    fireEvent.click(screen.getByRole("button", { name: "Moi" }));
    return kid;
  };
  const giveFive = async () => {
    fireEvent.click(screen.getByRole("button", { name: "Je participe" }));
    fireEvent.click(within(screen.getByRole("group", { name: "Combien de points" })).getByRole("button", { name: "5" }));
    fireEvent.click(screen.getByRole("button", { name: "Je mets 5 points" }));
  };

  it("verse dans la cagnotte : merci, confettis, écran rechargé, sans annonce en double", async () => {
    const kid = await mount(home(pot()));
    const after = pot({ saved: 45, shares: [{ childId: "c1", name: "Léo", points: 5 }] });
    const give = vi.spyOn(api, "giveToPot").mockResolvedValue({ given: 5, pot: after, child: child({ wallet: 7 }) });
    kid.mockResolvedValue(home(after, { child: child({ wallet: 7 }) }));
    await giveFive();
    expect(await screen.findByText("Merci ! +5 points dans la cagnotte de la famille.")).toBeTruthy();
    expect(give).toHaveBeenCalledWith(5);
    expect(confetti).toHaveBeenCalledTimes(1);
    expect(await screen.findByText("Tu as mis 5 points.")).toBeTruthy();
  });

  it("le versement qui remplit la cagnotte la fête une seule fois", async () => {
    const kid = await mount(home(pot({ saved: 95 })));
    const full = pot({ saved: 100, status: "reached" });
    vi.spyOn(api, "giveToPot").mockResolvedValue({ given: 5, pot: full, child: child({ wallet: 7 }) });
    kid.mockResolvedValue(home(full, { child: child({ wallet: 7 }) }));
    await giveFive();
    expect(await screen.findByText("La cagnotte de la famille est pleine, bravo à tous !")).toBeTruthy();
    await waitFor(() => expect(screen.getByRole("region", { name: "La cagnotte de la famille" }).className).toContain("full"));
    expect(confetti).toHaveBeenCalledTimes(1);
  });

  it("affiche le message de l'API, ou « Oups », si le versement échoue", async () => {
    await mount(home(pot()));
    vi.spyOn(api, "giveToPot").mockRejectedValueOnce(new ApiError(409, "La cagnotte de la famille est déjà pleine")).mockRejectedValueOnce(new Error("réseau"));
    await giveFive();
    expect(await screen.findByText("La cagnotte de la famille est déjà pleine")).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await giveFive();
    expect(await screen.findByText("Oups")).toBeTruthy();
    expect(confetti).not.toHaveBeenCalled();
  });

  it("fête sur la tablette le bonus d'équipe gagné pendant que l'écran est ouvert", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const kid = await mount(home(pot({ teamBonus: 2 })));
    expect(confetti).not.toHaveBeenCalled();
    kid.mockResolvedValue(home(pot({ teamBonus: 2, teamPoints: 2, saved: 42 })));
    await vi.advanceTimersByTimeAsync(20_000);
    expect(await screen.findByText("Bravo l'équipe ! +2 points dans la cagnotte de la famille.")).toBeTruthy();
    expect(confetti).toHaveBeenCalledTimes(1);
  });
});
