import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { api, ApiError } from "../src/data/api";
import type { Me } from "../src/data/types";
import { ParentApp, type ParentCtx } from "../src/pages/ParentApp";
import { ART_SRC } from "../src/ui/art";
import { behaviors, child, event, family, rewards } from "./parent-fixtures";

vi.mock("../src/data/api", async () => {
  const { apiMock } = await import("./parent-fixtures");
  class ApiError extends Error { constructor(public status: number, message: string) { super(message); } }
  return { api: apiMock(), ApiError, assetUrl: (p: string | null) => (p ? `http://api${p}` : null) };
});
// Les autres onglets sont hors de ce périmètre : des bouchons qui exposent le contexte.
let lastCtx: ParentCtx | null = null;
vi.mock("../src/pages/RulesTab", () => ({ RulesTab: (p: { ctx: ParentCtx }) => { lastCtx = p.ctx; return <p>onglet règles</p>; } }));
vi.mock("../src/pages/RewardsTab", () => ({ RewardsTab: () => <p>onglet boutique</p> }));
vi.mock("../src/pages/PurchasesTab", () => ({ PurchasesTab: () => <p>onglet achats</p> }));
vi.mock("../src/pages/SettingsTab", () => ({ SettingsTab: (p: { onLogout: () => void }) => <button onClick={p.onLogout}>onglet réglages</button> }));

const me: Me = { kind: "parent", family, parent: { id: "p1", name: "Grégoire", email: "g@exemple.fr" }, child: null };
const m = vi.mocked(api);

function serve(children = [child()], pending = 0) {
  m.family.mockResolvedValue({ family, parents: [] });
  m.children.mockResolvedValue({ children });
  m.behaviors.mockResolvedValue({ behaviors });
  m.rewards.mockResolvedValue({ rewards });
  m.redemptions.mockResolvedValue({ redemptions: Array.from({ length: pending }, (_, i) => ({
    id: `p${i}`, childId: "c1", rewardId: null, title: "Film", emoji: "🍿", costPoints: 10, status: "pending" as const, createdAt: 0,
  })) });
  m.child.mockResolvedValue({ child: child(), events: [event()] });
  m.claims.mockResolvedValue({ claims: [] });
  m.pot.mockResolvedValue({ pot: null });
}

beforeEach(() => { vi.clearAllMocks(); lastCtx = null; });
afterEach(cleanup);

describe("<ParentApp>", () => {
  it("montre Pépite pendant le chargement", () => {
    serve();
    m.family.mockReturnValue(new Promise(() => undefined));
    render(<ParentApp me={me} onLogout={() => undefined} />);
    expect(screen.getByRole("img", { name: "Chargement" })).toBeTruthy();
  });

  it("charge les missions cochées par les enfants et les annonce sur la carte", async () => {
    serve();
    m.claims.mockResolvedValue({ claims: [{ id: "k1", childId: "c1", behaviorId: "b3", title: "Aide à table", emoji: "i:bh-hands", points: 1, status: "pending" as const, createdAt: 0, late: false }] });
    render(<ParentApp me={me} onLogout={() => undefined} />);
    expect(await screen.findByText("1 mission à valider")).toBeTruthy();
  });

  it("charge le projet de famille et le donne aux onglets", async () => {
    serve();
    m.pot.mockResolvedValue({ pot: { id: "p1", title: "Sortie au parc", emoji: "i:rw-park", target: 100, saved: 30, teamBonus: 0, teamPoints: 0, status: "active" as const, shares: [] } });
    render(<ParentApp me={me} onLogout={() => undefined} />);
    await screen.findByRole("heading", { name: "Léo" });
    fireEvent.click(within(screen.getByRole("navigation", { name: "Navigation principale" })).getByRole("button", { name: /Règles/ }));
    await screen.findByText("onglet règles");
    expect(lastCtx?.data.pot).toMatchObject({ id: "p1", saved: 30 });
  });

  it("affiche une erreur illustrée et réessaie", async () => {
    serve();
    m.family.mockRejectedValueOnce(new Error("réseau"));
    render(<ParentApp me={me} onLogout={() => undefined} />);
    fireEvent.click(await screen.findByRole("button", { name: "Réessayer" }));
    expect(await screen.findByRole("heading", { name: "Léo" })).toBeTruthy();
    expect(m.family).toHaveBeenCalledTimes(2);
  });

  it("affiche la marque, la famille, le tableau de bord et des onglets illustrés", async () => {
    serve([child()], 2);
    const { container } = render(<ParentApp me={me} onLogout={() => undefined} />);
    expect(await screen.findByRole("heading", { name: "Léo" })).toBeTruthy();
    expect(screen.getByText("Famille Martin")).toBeTruthy();
    expect(container.querySelector(".brand")?.textContent).toBe("Objectif Enfant");
    expect(screen.getByText(/Bonjour Grégoire/)).toBeTruthy();
    const nav = screen.getByRole("navigation", { name: "Navigation principale" });
    const srcs = [...nav.querySelectorAll("img")].map((i) => i.getAttribute("src"));
    expect(srcs).toEqual(["nav-kids", "nav-rules", "nav-shop", "nav-purchases", "nav-settings"].map((k) => ART_SRC[k]));
    for (const label of ["Enfants", "Règles", "Boutique", "Achats", "Réglages"]) expect(screen.getByRole("button", { name: new RegExp(label) })).toBeTruthy();
    expect(nav.querySelector(".badge")?.textContent).toBe("2");
    expect(nav.textContent).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it("change d'onglet et transmet un contexte qui traduit les erreurs", async () => {
    serve();
    const onLogout = vi.fn();
    render(<ParentApp me={me} onLogout={onLogout} />);
    await screen.findByRole("heading", { name: "Léo" });
    fireEvent.click(screen.getByRole("button", { name: /Règles/ }));
    expect(screen.getByText("onglet règles")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Règles/ }).getAttribute("aria-current")).toBe("page");
    lastCtx?.fail(new ApiError(400, "Nom trop long"));
    expect(await screen.findByText("Nom trop long")).toBeTruthy();
    lastCtx?.fail(new Error("x"));
    expect(await screen.findByText("Oups, une erreur est survenue")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Achats/ }));
    expect(screen.getByText("onglet achats")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Réglages/ }));
    fireEvent.click(screen.getByText("onglet réglages"));
    expect(onLogout).toHaveBeenCalled();
  });

  it("« Gérer la boutique » ouvre l'onglet Boutique", async () => {
    serve();
    render(<ParentApp me={me} onLogout={() => undefined} />);
    fireEvent.click(await screen.findByRole("button", { name: /Gérer la boutique/ }));
    await waitFor(() => expect(screen.getByText("onglet boutique")).toBeTruthy());
  });
});
