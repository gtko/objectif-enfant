import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import confetti from "canvas-confetti";
import { api } from "../src/data/api";
import type { Child, Family, KidHome } from "../src/data/types";
import { KidApp } from "../src/pages/KidApp";
import { KidPanel } from "../src/pages/KidPanel";
import { LevelChip, ProgressModal } from "../src/pages/KidProgress";
import { badgeViews, earnedKeys, kidNews, LEVEL_NAMES, levelLabel, levelName, levelView, seenNow } from "../src/ui/progress";
import { child as parentChild, event, makeCtx } from "./parent-fixtures";

vi.mock("canvas-confetti", () => ({ default: vi.fn() }));

const family: Family = { id: "f", name: "Martin", timezone: "Europe/Paris", periodPoints: 10, centsPerPoint: 5, currency: "EUR", settleDays: [0, 1, 2, 3, 4, 5, 6], settleHour: 20, interestPercent: 0, streakBonus: 0 };
const kid = (xp: number, perfectPeriods = 0, hearts = 0, extra: Partial<Child> = {}): Child => ({
  id: "c1", name: "Léo", emoji: "🦊", color: "#ff8a3d", avatarUrl: null, wallet: 60, targetRewardId: null, onDemand: false,
  progress: { xp, perfectPeriods, hearts, streaks: 0 }, week: null, lastWeek: null, ...extra,
});
const home = (child: Child): KidHome => ({ family, child, redemptions: [], rewards: [], events: [], streak: null, missions: [], pot: null });

beforeEach(() => {
  localStorage.clear();
  vi.mocked(confetti).mockClear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("niveaux affichés", () => {
  it("nomme chaque niveau, et reste « Légende » au-delà du dixième", () => {
    expect(LEVEL_NAMES).toHaveLength(10);
    expect(levelName(1)).toBe("Petite étoile");
    expect(levelName(4)).toBe("Comète");
    expect(levelName(10)).toBe("Légende");
    expect(levelName(14)).toBe("Légende");
    expect(levelName(0)).toBe("Petite étoile");
  });
  it("situe l'enfant dans son niveau", () => {
    expect(levelView({ xp: 0 })).toEqual({ level: 1, name: "Petite étoile", xp: 0, into: 0, span: 25, left: 25 });
    expect(levelView({ xp: 85 })).toEqual({ level: 3, name: "Étoile brillante", xp: 85, into: 25, span: 60, left: 35 });
    expect(levelView({ xp: 1700 })).toEqual({ level: 11, name: "Légende", xp: 1700, into: 100, span: 400, left: 300 });
    expect(levelView({ xp: -5 }).xp).toBe(0);
    expect(levelLabel({ xp: 85 })).toBe("Niveau 3 · Étoile brillante");
  });
});

describe("badges affichés", () => {
  it("parle de journée ou de semaine selon le rythme", () => {
    const day = badgeViews({ xp: 0, perfectPeriods: 0, hearts: 0, streaks: 0 }, "journée");
    expect(day.map((b) => b.title)).toEqual(["Premiers points", "Journée en or", "Coup de cœur", "100 points", "5 journées en or", "Grand cœur", "Belle série", "500 points", "20 journées en or", "4 belles séries", "1 000 points"]);
    expect(day.find((b) => b.key === "gold-1")?.how).toBe("Garde tous tes points pendant une journée");
    expect(day.every((b) => !b.earned && b.art.startsWith("i:"))).toBe(true);
    const week = badgeViews({ xp: 120, perfectPeriods: 5, hearts: 1, streaks: 1 }, "semaine");
    expect(week.filter((b) => b.earned).map((b) => b.title)).toEqual(["Premiers points", "Semaine en or", "Coup de cœur", "100 points", "5 semaines en or", "Belle série"]);
    expect(week.find((b) => b.key === "streak-4")).toMatchObject({ title: "4 belles séries", how: "Réussis 4 séries de la semaine", value: 1, goal: 4 });
    expect(week.find((b) => b.key === "gold-20")).toMatchObject({ how: "Réussis 20 semaines sans perdre un point", value: 5, goal: 20 });
    expect(earnedKeys({ xp: 120, perfectPeriods: 5, hearts: 1, streaks: 0 })).toEqual(["xp-1", "gold-1", "heart-1", "xp-100", "gold-5"]);
  });
});

describe("kidNews", () => {
  const heart = event({ label: "Coup de cœur : a mis la table", emoji: "i:bh-heart", delta: 3, kind: "adjust" });
  const now = (wallet: number, xp: number, perfectPeriods = 0, hearts = 0, events = [heart]) => ({ wallet, progress: { xp, perfectPeriods, hearts, streaks: 0 }, events, period: "journée" });
  it("ne dit rien quand rien n'a changé", () => {
    const p = { xp: 30, perfectPeriods: 1, hearts: 0, streaks: 0 };
    expect(kidNews(seenNow(40, p), { wallet: 40, progress: p, events: [], period: "journée" })).toBeNull();
    expect(kidNews(seenNow(40, p), { wallet: 12, progress: p, events: [], period: "journée" })).toBeNull();
    expect(seenNow(40, p)).toEqual({ wallet: 40, level: 2, badges: ["xp-1", "gold-1"] });
  });
  it("annonce les points, le niveau gagné et les nouveaux badges", () => {
    const seen = { wallet: 20, level: 1, badges: ["xp-1"] };
    expect(kidNews(seen, now(30, 24, 0, 0, []))).toBe("+10 points dans ta cagnotte !");
    expect(kidNews(seen, now(30, 30, 1, 0, []))).toBe("+10 points dans ta cagnotte ! Niveau 2 : tu deviens Étoile filante ! Nouveau badge : Journée en or");
    expect(kidNews(seen, now(23, 24, 0, 1))).toBe("Coup de cœur : a mis la table ! +3 points surprise dans ta cagnotte Nouveau badge : Coup de cœur");
    expect(kidNews({ wallet: 20, level: 1, badges: [] }, now(20, 100, 1, 0, []))).toBe("Niveau 3 : tu deviens Étoile brillante ! Nouveaux badges : Premiers points, Journée en or, 100 points");
    // un badge gagné plus tard qu'un autre, plus loin dans la liste, est bien repéré
    expect(kidNews({ wallet: 20, level: 3, badges: ["xp-1", "gold-1", "xp-100"] }, now(20, 100, 1, 1, []))).toBe("Nouveau badge : Coup de cœur");
  });
});

describe("<LevelChip> / <ProgressModal>", () => {
  it("montre le niveau sous le prénom et ouvre la progression", () => {
    const onOpen = vi.fn();
    render(<LevelChip child={kid(85)} onOpen={onOpen} />);
    const chip = screen.getByRole("button", { name: "Niveau 3, Étoile brillante : voir ma progression" });
    expect(chip.textContent).toContain("Niv. 3 · Étoile brillante");
    expect(Math.round(parseFloat((chip.querySelector(".bar > span") as HTMLElement).style.width))).toBe(42);
    fireEvent.click(chip);
    expect(onOpen).toHaveBeenCalled();
  });
  it("détaille l'expérience et les badges gagnés ou à gagner", () => {
    const onClose = vi.fn();
    render(<ProgressModal child={kid(85, 1, 0)} period="journée" onClose={onClose} />);
    const dlg = within(screen.getByRole("dialog", { name: "Ma progression" }));
    expect(dlg.getByText("Niveau 3 · Étoile brillante")).toBeTruthy();
    expect(dlg.getByText("85 points gagnés en tout · encore 35 pour le niveau 4")).toBeTruthy();
    expect(dlg.getByText(/ne baissent jamais/)).toBeTruthy();
    expect(dlg.getByRole("heading", { name: /Mes badges/ }).textContent).toContain("2 sur 11");
    const tiles = dlg.getAllByRole("listitem");
    expect(tiles).toHaveLength(11);
    expect(tiles[1]?.className).toContain("earned");
    expect(tiles[1]?.textContent).toBe("Journée en orGagné !");
    expect(tiles[2]?.className).not.toContain("earned");
    expect(tiles[2]?.textContent).toBe("Coup de cœurReçois un coup de cœur de tes parents (0 / 1)");
    expect(tiles[3]?.textContent).toBe("100 pointsGagne 100 points en tout (85 / 100)");
    fireEvent.click(dlg.getByRole("button", { name: "Fermer" }));
    expect(onClose).toHaveBeenCalled();
  });
});

describe("<KidApp> progression", () => {
  const mount = async (data: KidHome) => {
    vi.spyOn(api, "kid").mockResolvedValue(data);
    render(<KidApp onLogout={() => undefined} />);
    await screen.findByRole("heading", { name: "Léo !" });
  };
  it("ouvre « Ma progression » depuis l'en-tête, sans rien fêter à la première visite", async () => {
    await mount(home(kid(130, 2, 1)));
    expect(confetti).not.toHaveBeenCalled();
    expect(localStorage.getItem("oe.kid.seenLevel")).toBe("4");
    expect(localStorage.getItem("oe.kid.seenBadges")).toBe("xp-1,gold-1,heart-1,xp-100");
    fireEvent.click(screen.getByRole("button", { name: /Niveau 4, Comète/ }));
    const dlg = screen.getByRole("dialog", { name: "Ma progression" });
    expect(within(dlg).getByText("Journée en or")).toBeTruthy();
    fireEvent.click(within(dlg).getByRole("button", { name: "Fermer" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("fête un niveau gagné et un nouveau badge depuis la dernière visite", async () => {
    localStorage.setItem("oe.kid.seenWallet", "60");
    localStorage.setItem("oe.kid.seenLevel", "1");
    localStorage.setItem("oe.kid.seenBadges", "xp-1");
    await mount(home(kid(30, 1, 0)));
    expect(confetti).toHaveBeenCalled();
    expect(screen.getByRole("status").textContent).toContain("Niveau 2 : tu deviens Étoile filante ! Nouveau badge : Journée en or");
    expect(localStorage.getItem("oe.kid.seenLevel")).toBe("2");
    expect(localStorage.getItem("oe.kid.seenBadges")).toBe("xp-1,gold-1");
    expect(localStorage.getItem("oe.kid.seenWallet")).toBe("60");
  });
  it("sans badge déjà vu, garde une liste vide et ne refête rien ensuite", async () => {
    localStorage.setItem("oe.kid.seenBadges", "");
    localStorage.setItem("oe.kid.seenLevel", "1");
    await mount(home(kid(0)));
    expect(confetti).not.toHaveBeenCalled();
    expect(localStorage.getItem("oe.kid.seenBadges")).toBe("");
  });
});

describe("<KidPanel> progression", () => {
  it("montre le niveau et le nombre de badges au parent", async () => {
    vi.spyOn(api, "child").mockResolvedValue({ child: parentChild(), events: [] });
    render(<KidPanel ctx={makeCtx()} child={parentChild({ progress: { xp: 130, perfectPeriods: 2, hearts: 0, streaks: 0 } })} onBack={() => undefined} />);
    expect(screen.getByText("Niveau 4 · Comète · 3 badges")).toBeTruthy();
    cleanup();
    render(<KidPanel ctx={makeCtx()} child={parentChild({ progress: { xp: 1, perfectPeriods: 0, hearts: 0, streaks: 0 } })} onBack={() => undefined} />);
    await waitFor(() => expect(screen.getByText("Niveau 1 · Petite étoile · 1 badge")).toBeTruthy());
  });
});
