import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { api } from "../src/data/api";
import { KidPanel } from "../src/pages/KidPanel";
import { KidsTab } from "../src/pages/KidsTab";
import { isPaused, PresenceToggle } from "../src/pages/Presence";
import { child, dailyFamily, event, makeCtx } from "./parent-fixtures";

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

const PAUSED = { id: "w1", startAt: 0, endAt: Date.now() + 3_600_000, max: 0, score: 0, paused: true };
const OPEN = { id: "w1", startAt: 0, endAt: Date.now() + 3_600_000, max: 10, score: 9, paused: false };
/** Belle-fille en garde alternée : ses journées commencent en pause. */
const zoe = (over = {}) => child({ id: "c2", name: "Zoé", onDemand: true, week: PAUSED, ...over });

describe("isPaused", () => {
  it("n'est vrai que pour une période en pause", () => {
    expect(isPaused(zoe())).toBe(true);
    expect(isPaused(zoe({ week: OPEN }))).toBe(false);
    expect(isPaused(child({ week: null }))).toBe(false);
  });
});

describe("<PresenceToggle>", () => {
  it("n'affiche rien pour un enfant présent tous les jours, ni sans période", () => {
    const { container } = render(<PresenceToggle ctx={makeCtx()} child={child()} />);
    expect(container.textContent).toBe("");
    cleanup();
    expect(render(<PresenceToggle ctx={makeCtx()} child={zoe({ week: null })} />).container.textContent).toBe("");
  });

  it("débloque une journée en pause", async () => {
    const ctx = makeCtx({ family: dailyFamily });
    const onDone = vi.fn(async () => undefined);
    m.setPresence.mockResolvedValue({ child: zoe({ week: OPEN }) });
    render(<PresenceToggle ctx={ctx} child={zoe()} onDone={onDone} />);
    expect(screen.getByText("En pause")).toBeTruthy();
    expect(screen.getByText("Pas de points à gagner tant que la journée de Zoé n'est pas débloquée.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Débloquer la journée" }));
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Journée débloquée : Zoé a 10 points à garder"));
    expect(m.setPresence).toHaveBeenCalledWith("c2", true);
    expect(ctx.reload).toHaveBeenCalled();
    expect(onDone).toHaveBeenCalled();
    expect((screen.getByRole("button", { name: "Débloquer la journée" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("remet en pause une journée débloquée par erreur, et signale un échec", async () => {
    const ctx = makeCtx({ family: dailyFamily });
    m.setPresence.mockResolvedValueOnce({ child: zoe() }).mockRejectedValueOnce(new Error("non"));
    render(<PresenceToggle ctx={ctx} child={zoe({ week: OPEN })} />);
    expect(screen.queryByText("En pause")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Remettre la journée en pause" }));
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Journée de Zoé remise en pause"));
    expect(m.setPresence).toHaveBeenCalledWith("c2", false);
    fireEvent.click(screen.getByRole("button", { name: "Remettre la journée en pause" }));
    await waitFor(() => expect(ctx.fail).toHaveBeenCalled());
  });

  it("parle de la semaine au rythme hebdomadaire, même pour un enfant mis en pause sans être en garde alternée", () => {
    render(<PresenceToggle ctx={makeCtx()} child={child({ week: { ...PAUSED } })} />);
    expect(screen.getByRole("button", { name: "Débloquer la semaine" })).toBeTruthy();
    expect(screen.getByText(/tant que la semaine de Léo n'est pas débloquée/)).toBeTruthy();
  });
});

describe("enfant en pause dans les écrans parents", () => {
  it("tableau de bord : pas d'anneau ni de boutons de points, un bouton pour débloquer, sans ouvrir la fiche", async () => {
    const ctx = makeCtx({ family: dailyFamily, children: [child({ week: OPEN }), zoe()] });
    m.setPresence.mockResolvedValue({ child: zoe({ week: OPEN }) });
    render(<KidsTab ctx={ctx} />);
    const card = screen.getByRole("article", { name: "Fiche de Zoé" });
    expect(within(card).queryByRole("img", { name: /sur/ })).toBeNull();
    expect(within(card).queryByRole("button", { name: "− 1 point" })).toBeNull();
    fireEvent.click(within(card).getByRole("button", { name: "Débloquer la journée" }));
    await waitFor(() => expect(m.setPresence).toHaveBeenCalledWith("c2", true));
    expect(screen.queryByRole("heading", { level: 1, name: "Zoé" })).toBeNull();
    const leo = screen.getByRole("article", { name: "Fiche de Léo" });
    expect(within(leo).getByRole("img", { name: "9 sur 10" })).toBeTruthy();
    expect(within(leo).queryByRole("button", { name: /pause/ })).toBeNull();
    // seuls les points des enfants présents comptent dans le bandeau
    expect(screen.getByText("9 / 10")).toBeTruthy();
  });

  it("tableau de bord : une journée débloquée garde ses boutons et peut repasser en pause", () => {
    render(<KidsTab ctx={makeCtx({ family: dailyFamily, children: [zoe({ week: OPEN })] })} />);
    const card = screen.getByRole("article", { name: "Fiche de Zoé" });
    expect(within(card).getByRole("button", { name: "− 1 point" })).toBeTruthy();
    expect(within(card).getByRole("button", { name: "Remettre la journée en pause" })).toBeTruthy();
  });

  it("fiche : tuiles bloquées, « Journée en pause » à la place du compte à rebours, pas de faux plafond", async () => {
    const ctx = makeCtx({ family: dailyFamily });
    m.setPresence.mockResolvedValue({ child: zoe({ week: OPEN }) });
    render(<KidPanel ctx={ctx} child={zoe()} onBack={() => undefined} />);
    expect(screen.getByText("Journée en pause")).toBeTruthy();
    expect(screen.queryByText(/^Bilan de la journée dans/)).toBeNull();
    expect(screen.queryByText(/Plafond de 0 points/)).toBeNull();
    expect(screen.queryByRole("img", { name: /sur/ })).toBeNull();
    expect((document.querySelector("button.tap.rule") as HTMLButtonElement).disabled).toBe(true);
    expect((document.querySelector("button.tap.bonus") as HTMLButtonElement).disabled).toBe(true);
    m.child.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Débloquer la journée" }));
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Journée débloquée : Zoé a 10 points à garder"));
    expect(m.child).toHaveBeenCalledWith("c2");
  });

  it("fiche : la case « N'est pas là tous les jours » s'enregistre avec les autres réglages", async () => {
    const ctx = makeCtx({ family: dailyFamily });
    m.updateChild.mockResolvedValue({ child: zoe() });
    render(<KidPanel ctx={ctx} child={child({ week: OPEN })} onBack={() => undefined} />);
    fireEvent.click(screen.getByRole("button", { name: /Modifier/ }));
    const box = screen.getByLabelText(/N'est pas là tous les jours/) as HTMLInputElement;
    expect(box.checked).toBe(false);
    expect(screen.getByText(/garde alternée : sa journée reste en pause/)).toBeTruthy();
    fireEvent.click(box);
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(m.updateChild).toHaveBeenCalledWith("c1", expect.objectContaining({ name: "Léo", onDemand: true })));
  });
});

describe("<PresenceToggle> en méthode positive", () => {
  it("annonce des points à gagner, pas à garder", async () => {
    const ctx = makeCtx({ family: { ...dailyFamily, positive: true } });
    m.setPresence.mockResolvedValue({ child: zoe({ week: OPEN }) });
    render(<PresenceToggle ctx={ctx} child={zoe()} />);
    fireEvent.click(screen.getByRole("button", { name: "Débloquer la journée" }));
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Journée débloquée : Zoé peut gagner jusqu'à 10 points"));
  });
});
