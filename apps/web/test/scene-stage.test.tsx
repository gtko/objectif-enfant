import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Backdrop } from "../src/ui/scene/Backdrop";
import { hudNow } from "../src/ui/scene/game";
import { SAMPLE } from "../src/ui/scene/quality";
import { startStage, webgl, type Painter } from "../src/ui/scene/stage";
import { setScene, sceneState, usePlace } from "../src/ui/scene/store";

const engine = vi.hoisted(() => ({ render: vi.fn(), setPixelRatio: vi.fn(), setSize: vi.fn(), dispose: vi.fn(), shadowMap: { enabled: false, type: 0, autoUpdate: true, needsUpdate: false } }));
vi.mock("three", async (original) => ({ ...(await original<typeof import("three")>()), WebGLRenderer: vi.fn(function () { return engine; }) }));

let frame: FrameRequestCallback | null = null;
let now = 0;
/** Avance l'horloge et joue l'image demandée. */
const step = (ms: number, times = 1): void => {
  for (let i = 0; i < times; i++) { now += ms; const run = frame; frame = null; run?.(now); }
};

beforeEach(() => {
  now = 0;
  vi.clearAllMocks();
  vi.stubGlobal("requestAnimationFrame", (f: FrameRequestCallback) => { frame = f; return 1; });
  vi.stubGlobal("cancelAnimationFrame", () => { frame = null; });
  setScene({ place: "kid", power: 0.5 });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const start = (still: boolean) => startStage(document.createElement("canvas"), { hour: 12, still, paint: () => engine as unknown as Painter });

describe("startStage", () => {
  it("dessine au plus 30 images par seconde", () => {
    const stop = start(false);
    step(40);
    step(10);
    expect(engine.render).toHaveBeenCalledTimes(1);
    step(30);
    expect(engine.render).toHaveBeenCalledTimes(2);
    stop();
    expect(engine.dispose).toHaveBeenCalledOnce();
    expect(frame).toBeNull();
  });
  it("se met en pause quand l'écran du héros a sa propre scène, ou que l'appli est cachée", () => {
    const stop = start(false);
    setScene({ place: "hero" });
    step(40, 3);
    expect(engine.render).toHaveBeenCalledTimes(1);
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    document.dispatchEvent(new Event("visibilitychange"));
    expect(frame).toBeNull();
    hidden.mockRestore();
    stop();
  });
  it("baisse la définition sur un appareil lent, puis fige l'image", () => {
    const stop = start(false);
    engine.setPixelRatio.mockClear();
    step(90, SAMPLE * 4);
    expect(engine.setPixelRatio.mock.calls.length).toBeGreaterThan(1);
    engine.render.mockClear();
    step(90, 10);
    expect(engine.render.mock.calls.length).toBeLessThanOrEqual(1);
    stop();
  });
  it("mouvements réduits : une image par lieu, redessinée si la taille change ou si le contexte revient", () => {
    const canvas = document.createElement("canvas");
    const stop = startStage(canvas, { hour: 22, still: true, paint: () => engine as unknown as Painter });
    step(40, 5);
    expect(engine.render).toHaveBeenCalledTimes(1);
    setScene({ place: "shop" });
    step(40, 5);
    expect(engine.render).toHaveBeenCalledTimes(2);
    window.dispatchEvent(new Event("resize"));
    step(40, 5);
    expect(engine.render).toHaveBeenCalledTimes(3);
    canvas.dispatchEvent(new Event("webglcontextrestored"));
    step(40, 5);
    expect(engine.render).toHaveBeenCalledTimes(4);
    stop();
  });
  it("arrête le jeu sur un appareil incapable de le suivre, et le dit à l'écran", () => {
    setScene({ place: "world" });
    const stop = start(false);
    step(1000, 8);
    expect(hudNow().status).toBe("failed");
    engine.render.mockClear();
    step(1000, 5);
    expect(engine.render.mock.calls.length).toBeLessThanOrEqual(1);
    stop();
  });
  it("calcule les ombres une seule fois", () => {
    webgl(document.createElement("canvas"));
    expect(engine.shadowMap).toMatchObject({ enabled: true, autoUpdate: false, needsUpdate: true });
  });
});

describe("Backdrop", () => {
  it("montre le décor une fois chargé, caché des lecteurs d'écran, et l'arrête en partant", async () => {
    const { container, unmount } = render(<Backdrop />);
    expect(container.querySelector(".scene")?.getAttribute("aria-hidden")).toBe("true");
    await waitFor(() => expect(container.querySelector("canvas")?.className).toBe("on"));
    unmount();
    expect(engine.dispose).toHaveBeenCalled();
  });
  it("garde le ciel de repli sans WebGL", async () => {
    const three = await import("three");
    vi.mocked(three.WebGLRenderer).mockImplementationOnce(function () { throw new Error("pas de WebGL"); });
    const { container } = render(<Backdrop />);
    await waitFor(() => expect(three.WebGLRenderer).toHaveBeenCalled());
    await Promise.resolve();
    expect(container.querySelector("canvas")?.className).toBe("");
  });
});

describe("usePlace", () => {
  it("annonce le lieu et la force du phare", () => {
    function Screen() { usePlace("history", 0.8); return null; }
    render(<Screen />);
    expect(sceneState()).toMatchObject({ place: "history", power: 0.8 });
  });
});
