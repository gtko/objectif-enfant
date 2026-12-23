import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Street } from "../src/pages/Street";
import { resetStreet, tell } from "../src/ui/street/link";

const stage = vi.hoisted(() => ({ start: vi.fn(), stop: vi.fn() }));
vi.mock("../src/ui/street/stage", () => ({ startStreet: stage.start }));

describe("<Street>", () => {
  beforeEach(() => { stage.stop.mockClear(); stage.start.mockReset().mockResolvedValue({ stop: stage.stop }); resetStreet(); });
  afterEach(() => { cleanup(); window.history.replaceState(null, "", "/"); });
  it("montre le chargement, puis la mission jusqu'au bout", async () => {
    window.history.replaceState(null, "", "/rue?qualite=low&webgpu");
    const { unmount } = render(<Street />);
    act(() => tell({ part: 0.5 }));
    expect(screen.getByRole("progressbar").getAttribute("value")).toBe("50");
    await vi.waitFor(() => expect(stage.start).toHaveBeenCalledWith(expect.anything(), { tier: "low", webgl: false }));
    act(() => tell({ status: "ready", api: "WebGL 2", fps: 41.6, worst: 30, near: "baker" }));
    expect(screen.getByText(/42 images\/s · au pire 30 · WebGL 2/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Maître Froment" }));
    fireEvent.click(screen.getByRole("button", { name: "12" }));
    fireEvent.click(screen.getByRole("button", { name: "Continuer" }));
    expect(screen.getByText(/Apporte le pain/)).toBeTruthy();
    unmount();
    await vi.waitFor(() => expect(stage.stop).toHaveBeenCalled());
  });
  it("explique quand la 3D ne démarre pas", async () => {
    stage.start.mockRejectedValue(new Error("pas de carte graphique"));
    render(<Street />);
    expect(await screen.findByText("La rue ne s'affiche pas")).toBeTruthy();
    expect(stage.start).toHaveBeenCalledWith(expect.anything(), { tier: undefined, webgl: true });
  });
});
