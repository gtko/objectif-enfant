import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import confetti from "canvas-confetti";
import { api, ApiError } from "../src/data/api";
import type { Child, Family, KidHome, Mission } from "../src/data/types";
import { KidApp } from "../src/pages/KidApp";
import { approvedNews, freshlyApproved, Missions, missionState } from "../src/pages/KidMissions";

vi.mock("canvas-confetti", () => ({ default: vi.fn() }));

const mission = (id: string, status: Mission["status"] = null, over: Partial<Mission> = {}): Mission => ({
  id, title: `Mission ${id}`, emoji: "i:bh-hands", points: 1, claimId: status ? `claim-${id}` : null, status, ...over,
});
const family: Family = { id: "f", name: "Martin", timezone: "Europe/Paris", periodPoints: 10, centsPerPoint: 5, currency: "EUR", settleDays: [0, 1, 2, 3, 4, 5, 6], settleHour: 20, interestPercent: 0, streakBonus: 0 };
const child = (extra: Partial<Child> = {}): Child => ({
  id: "c1", name: "Léo", emoji: "🦊", color: "#ff8a3d", avatarUrl: null, wallet: 12, targetRewardId: null, onDemand: false, progress: { xp: 0, perfectPeriods: 0, hearts: 0, streaks: 0 },
  week: { id: "w1", startAt: 0, endAt: Date.now() + 3_600_000, max: 10, score: 8, paused: false }, lastWeek: null, ...extra,
});
const home = (missions: Mission[], extra: Partial<KidHome> = {}): KidHome => ({ family, child: child(), redemptions: [], rewards: [], events: [], streak: null, missions, pot: null, ...extra });

beforeEach(() => {
  localStorage.clear();
  vi.mocked(confetti).mockClear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("missionState", () => {
  it("dit où en est la mission", () => {
    expect(missionState({ status: null, points: 1 })).toEqual({ tone: "todo", label: "Je l'ai fait ! (+1 point)" });
    expect(missionState({ status: null, points: 3 }).label).toBe("Je l'ai fait ! (+3 points)");
    expect(missionState({ status: "pending", points: 1 })).toEqual({ tone: "wait", label: "En attente de papa ou maman" });
    expect(missionState({ status: "approved", points: 1 })).toEqual({ tone: "done", label: "Validé, bravo !" });
    expect(missionState({ status: "refused", points: 1 })).toEqual({ tone: "no", label: "Pas cette fois" });
  });
});

describe("freshlyApproved / approvedNews", () => {
  it("ne retient que les missions qui attendaient et viennent d'être validées", () => {
    const before = [mission("a", "pending"), mission("b", "pending"), mission("c"), mission("d", "approved")];
    const after = [mission("a", "approved"), mission("b", "refused"), mission("c", "approved"), mission("d", "approved"), mission("e", "approved")];
    expect(freshlyApproved(before, after)).toEqual(["Mission a"]);
    expect(freshlyApproved([], after)).toEqual([]);
  });
  it("accorde l'annonce", () => {
    expect(approvedNews(["Mettre la table"])).toBe("Mission validée : Mettre la table. Bravo !");
    expect(approvedNews(["A", "B"])).toBe("2 missions validées. Bravo !");
  });
});

describe("<Missions>", () => {
  it("coche une mission à faire, décoche une mission en attente, verrouille le reste", () => {
    const onClaim = vi.fn();
    const onCancel = vi.fn();
    const list = [mission("a"), mission("b", "pending"), mission("c", "approved"), mission("d", "refused")];
    render(<Missions missions={list} paused={false} onClaim={onClaim} onCancel={onCancel} />);
    const box = within(screen.getByRole("region", { name: "Mes missions" }));
    const [a, b, c, d] = box.getAllByRole("button") as HTMLButtonElement[];
    expect(a.className).toContain("todo");
    expect(a.getAttribute("aria-pressed")).toBe("false");
    expect(b.getAttribute("aria-pressed")).toBe("true");
    expect(b.textContent).toContain("En attente de papa ou maman");
    expect([a.disabled, b.disabled, c.disabled, d.disabled]).toEqual([false, false, true, true]);
    fireEvent.click(a);
    expect(onClaim).toHaveBeenCalledWith(list[0]);
    fireEvent.click(b);
    expect(onCancel).toHaveBeenCalledWith(list[1]);
    expect(onClaim).toHaveBeenCalledTimes(1);
  });

  it("disparaît sans mission, ou quand la période est en pause", () => {
    const noop = () => undefined;
    const { container, rerender } = render(<Missions missions={[]} paused={false} onClaim={noop} onCancel={noop} />);
    expect(container.innerHTML).toBe("");
    rerender(<Missions missions={[mission("a")]} paused onClaim={noop} onCancel={noop} />);
    expect(container.innerHTML).toBe("");
  });
});

describe("<KidApp> missions", () => {
  const mount = async (data: KidHome) => {
    const kid = vi.spyOn(api, "kid").mockResolvedValue(data);
    render(<KidApp onLogout={() => undefined} />);
    await screen.findByRole("heading", { name: "Léo !" });
    fireEvent.click(screen.getByRole("button", { name: "Moi" }));
    return kid;
  };

  it("coche une mission : l'API est appelée, un mot rassure, l'écran se recharge", async () => {
    const kid = await mount(home([mission("b3", null, { title: "Aide à table" })]));
    const claim = vi.spyOn(api, "claimMission").mockResolvedValue({ missions: [] });
    kid.mockResolvedValue(home([mission("b3", "pending", { title: "Aide à table" })]));
    fireEvent.click(screen.getByRole("button", { name: /Aide à table/ }));
    expect(await screen.findByText("C'est noté ! Papa ou maman valide avec toi ce soir.")).toBeTruthy();
    expect(claim).toHaveBeenCalledWith("b3");
    await waitFor(() => expect(screen.getByRole("button", { name: /Aide à table/ }).getAttribute("aria-pressed")).toBe("true"));
    expect(confetti).not.toHaveBeenCalled();
  });

  it("décoche une mission en attente", async () => {
    await mount(home([mission("b3", "pending", { title: "Aide à table" })]));
    const cancel = vi.spyOn(api, "cancelClaim").mockResolvedValue({ missions: [] });
    fireEvent.click(screen.getByRole("button", { name: /Aide à table/ }));
    expect(await screen.findByText("Mission décochée : Aide à table")).toBeTruthy();
    expect(cancel).toHaveBeenCalledWith("claim-b3");
  });

  it("affiche le message de l'API, ou « Oups », si ça échoue", async () => {
    await mount(home([mission("a")]));
    vi.spyOn(api, "claimMission").mockRejectedValueOnce(new ApiError(409, "Tu as déjà coché cette mission")).mockRejectedValueOnce(new Error("réseau"));
    fireEvent.click(screen.getByRole("button", { name: /Mission a/ }));
    expect(await screen.findByText("Tu as déjà coché cette mission")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Mission a/ }));
    expect(await screen.findByText("Oups")).toBeTruthy();
  });

  it("fête sur la tablette la mission qu'un parent vient de valider", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const kid = await mount(home([mission("a", "pending", { title: "Mettre la table" })]));
    expect(confetti).not.toHaveBeenCalled();
    kid.mockResolvedValue(home([mission("a", "approved", { title: "Mettre la table" })]));
    await vi.advanceTimersByTimeAsync(20_000);
    expect(await screen.findByText("Mission validée : Mettre la table. Bravo !")).toBeTruthy();
    expect(confetti).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: /Mettre la table/ }).textContent).toContain("Validé, bravo !");
  });

  it("cache les missions quand la journée est en pause", async () => {
    const paused = { id: "w1", startAt: 0, endAt: Date.now() + 3_600_000, max: 0, score: 0, paused: true };
    await mount(home([mission("a")], { child: child({ onDemand: true, week: paused }) }));
    expect(screen.queryByRole("region", { name: "Mes missions" })).toBeNull();
  });
});
