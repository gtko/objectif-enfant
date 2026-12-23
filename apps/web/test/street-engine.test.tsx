import { PerspectiveCamera, Scene } from "three/webgpu";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { startEngine } from "../src/ui/street/engine";
import { daylight, SUN } from "../src/ui/street/sky";

const calls = vi.hoisted(() => ({ ratio: [] as number[], size: [] as number[][], renders: 0, freed: 0, webgl: [] as boolean[], outputs: [] as unknown[], drawn: [] as unknown[], ready: [] as (() => void)[] }));
vi.mock("three/webgpu", async (original) => ({
  ...(await original<typeof import("three/webgpu")>()),
  WebGPURenderer: class {
    shadowMap = {};
    backend: object;
    constructor({ forceWebGL }: { forceWebGL: boolean }) { calls.webgl.push(forceWebGL); this.backend = forceWebGL ? { createRenderPipeline: (_target: unknown, promises: Promise<unknown>[]) => { promises.push(new Promise<void>((go) => calls.ready.push(go))); } } : { isWebGPUBackend: true }; calls.drawn.push(this.backend); }
    async init() { /* pas de carte graphique dans les tests */ }
    setPixelRatio(ratio: number) { calls.ratio.push(ratio); }
    setSize(...size: number[]) { calls.size.push(size); }
    dispose() { calls.freed++; }
  },
  RenderPipeline: class {
    set outputNode(node: unknown) { calls.outputs.push(node); }
    render() { calls.renders++; }
    dispose() { calls.freed++; }
  },
}));

const start = (options: Parameters<typeof startEngine>[3]) => startEngine(document.createElement("canvas"), new Scene(), new PerspectiveCamera(), options);

describe("moteur de la rue", () => {
  beforeEach(() => {
    Object.assign(calls, { ratio: [], size: [], renders: 0, freed: 0, webgl: [], outputs: [], drawn: [], ready: [] });
    vi.stubGlobal("devicePixelRatio", 3);
  });
  it("prend WebGPU, puis baisse la définition avec la qualité", async () => {
    const engine = await start({ tier: "high" });
    expect(engine.api).toBe("WebGPU");
    engine.resize(800, 600);
    engine.render();
    engine.setTier("low");
    expect(calls).toMatchObject({ ratio: [1.5, 1.5, 0.8], size: [[800, 600, false]], renders: 1 });
    expect(calls.outputs).toHaveLength(2);
    engine.dispose();
    expect(calls.freed).toBe(3);
  });
  it("change de qualité derrière l'ancienne image, une fois les programmes prêts", async () => {
    const engine = await start({ tier: "high", webgl: true }), backend = calls.drawn[0] as { createRenderPipeline(target: unknown, promises: null): void };
    backend.createRenderPipeline({}, null);
    expect(engine.pending).toBe(1);
    engine.setTier("low");
    for (let i = 0; i < 4; i++) engine.render();
    expect(calls).toMatchObject({ renders: 8, freed: 0 });
    calls.ready[0]?.();
    await new Promise((go) => { setTimeout(go, 0); });
    expect(engine.pending).toBe(0);
    engine.render();
    engine.render();
    expect(calls).toMatchObject({ renders: 10, freed: 1 });
  });
  it("sait se passer de WebGPU", async () => {
    expect((await start({ tier: "medium", webgl: true })).api).toBe("WebGL 2");
    expect(calls.webgl).toEqual([true]);
  });
});

describe("lumière de la rue", () => {
  it("suit le héros par pas, soleil toujours dans la même direction", () => {
    const scene = new Scene(), light = daylight(scene, 1024);
    expect(scene.children).toContain(light.group);
    expect(light.sun.shadow.mapSize.x).toBe(1024);
    light.follow({ x: 9, y: 5, z: -5 });
    expect(light.sun.target.position.toArray()).toEqual([8, 4, -4]);
    expect(light.sun.position.clone().sub(light.sun.target.position).normalize().dot(SUN.clone().normalize())).toBeCloseTo(1);
  });
});
