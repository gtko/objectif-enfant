/** Moteur de la rue : nouveau rendu de three.js (WebGPU, avec WebGL 2 en secours), ombres douces, coins assombris et halos. */
import { ACESFilmicToneMapping, type Camera, PCFShadowMap, RenderPipeline, type Scene, WebGPURenderer } from "three/webgpu";
import { ao } from "three/addons/tsl/display/GTAONode.js";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { denoise } from "three/addons/tsl/display/DenoiseNode.js";
import { luminance, mix, mrt, normalView, output, pass, saturation, smoothstep, vec3, vec4 } from "three/tsl";
import { ratioOf, TIERS, type Tier } from "./gauge";
import { dusk, gloom } from "./gloom";

export interface Engine {
  /** « WebGPU » ou « WebGL 2 », affiché à côté de la fluidité. */
  api: string;
  resize(width: number, height: number): void;
  setTier(tier: Tier): void;
  render(): void;
  /** Programmes graphiques encore en préparation : ce qui en dépend ne se voit pas encore. */
  readonly pending: number;
  dispose(): void;
}

function finish(renderer: WebGPURenderer, scene: Scene, camera: Camera, tier: Tier): RenderPipeline {
  const spec = TIERS[tier], pipeline = new RenderPipeline(renderer), base = pass(scene, camera);
  if (spec.ao) base.setMRT(mrt({ output, normal: normalView }));
  const color = base.getTextureNode("output");
  let lit = color.rgb;
  if (spec.ao) {
    const depth = base.getTextureNode("depth"), normal = base.getTextureNode("normal"), shade = ao(depth, normal, camera);
    shade.resolutionScale = 0.5;
    shade.radius.value = 0.6;
    shade.scale.value = 1.25;
    lit = lit.mul(vec3(denoise(shade.getTextureNode(), { depth, normal, camera }).r));
  }
  // La Grisaille : le monde perd ses couleurs et bleuit un peu ; seuls les feux gardent les leurs.
  const light = luminance(lit), bright = saturation(lit, 1.12).mul(mix(vec3(0.93, 0.98, 1.1), vec3(1.05, 1.01, 0.94), smoothstep(0.04, 0.5, light))), grey = vec3(light).mul(vec3(0.86, 0.92, 1.06)), warm = smoothstep(1.2, 2, lit.r.sub(lit.b)), day = mix(bright, grey, gloom.mul(warm.oneMinus())), graded = vec4(mix(day, day.mul(vec3(0.2, 0.29, 0.55)), dusk.mul(warm.oneMinus())), 1);
  pipeline.outputNode = spec.bloom ? graded.add(bloom(graded, 0.14, 0.5, 0.92)) : graded;
  return pipeline;
}

export interface Backend { createRenderPipeline?(target: unknown, promises: Promise<unknown>[] | null): void }
/** Prépare les programmes graphiques en parallèle, sans jamais bloquer une image : un objet se montre quand le sien est prêt. */
export function compileAside(backend: Backend): { left: number } {
  const count = { left: 0 }, make = backend.createRenderPipeline?.bind(backend);
  if (make) backend.createRenderPipeline = (target, promises) => {
    const own = promises ?? [], before = own.length;
    make(target, own);
    for (const one of own.slice(before)) { count.left++; one.finally(() => { count.left--; }).catch(() => undefined); }
  };
  return count;
}

export async function startEngine(canvas: HTMLCanvasElement, scene: Scene, camera: Camera, options: { tier: Tier; webgl?: boolean }): Promise<Engine> {
  const renderer = new WebGPURenderer({ canvas, antialias: true, powerPreference: "high-performance", forceWebGL: options.webgl ?? false });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  await renderer.init();
  const programs = compileAside(renderer.backend as Backend);
  let pipeline = finish(renderer, scene, camera, options.tier), next: { pipeline: RenderPipeline; frames: number } | null = null;
  let area = 1, { tier } = options;
  const setRatio = (): void => renderer.setPixelRatio(ratioOf(tier, window.devicePixelRatio || 1, area));
  setRatio();
  return {
    api: "isWebGPUBackend" in renderer.backend ? "WebGPU" : "WebGL 2",
    resize: (width, height) => { area = width * height; setRatio(); renderer.setSize(width, height, false); },
    setTier: (wanted) => {
      tier = wanted;
      setRatio();
      next?.pipeline.dispose();
      next = { pipeline: finish(renderer, scene, camera, tier), frames: 0 };
    },
    render: () => {
      // La nouvelle qualité se prépare derrière l'ancienne : l'image ne clignote pas.
      if (next) {
        next.pipeline.render();
        if (++next.frames > 2 && programs.left === 0) { pipeline.dispose(); ({ pipeline } = next); next = null; return; }
      }
      pipeline.render();
    },
    get pending() { return programs.left; },
    dispose: () => { next?.pipeline.dispose(); pipeline.dispose(); renderer.dispose(); },
  };
}
