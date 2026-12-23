/** Moteur de la rue : nouveau rendu de three.js (WebGPU, avec WebGL 2 en secours), ombres douces, coins assombris et halos. */
import { ACESFilmicToneMapping, type Camera, PCFShadowMap, RenderPipeline, type Scene, WebGPURenderer } from "three/webgpu";
import { ao } from "three/addons/tsl/display/GTAONode.js";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { denoise } from "three/addons/tsl/display/DenoiseNode.js";
import { luminance, mix, mrt, normalView, output, pass, saturation, smoothstep, vec3, vec4 } from "three/tsl";
import { TIERS, type Tier } from "./gauge";
import { dusk, gloom } from "./gloom";

export interface Engine {
  /** « WebGPU » ou « WebGL 2 », affiché à côté de la fluidité. */
  api: string;
  resize(width: number, height: number): void;
  setTier(tier: Tier): void;
  render(): void;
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
  const bright = saturation(lit, 1.06), grey = vec3(luminance(lit)).mul(vec3(0.86, 0.92, 1.06)), warm = smoothstep(0.55, 1.4, lit.r.sub(lit.b)), day = mix(bright, grey, gloom.mul(warm.oneMinus())), graded = vec4(mix(day, day.mul(vec3(0.2, 0.29, 0.55)), dusk.mul(warm.oneMinus())), 1);
  pipeline.outputNode = spec.bloom ? graded.add(bloom(graded, 0.14, 0.5, 0.92)) : graded;
  return pipeline;
}

export async function startEngine(canvas: HTMLCanvasElement, scene: Scene, camera: Camera, options: { tier: Tier; webgl?: boolean }): Promise<Engine> {
  const renderer = new WebGPURenderer({ canvas, antialias: true, powerPreference: "high-performance", forceWebGL: options.webgl ?? false });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  await renderer.init();
  let pipeline = finish(renderer, scene, camera, options.tier);
  const setRatio = (tier: Tier): void => renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, TIERS[tier].ratio));
  setRatio(options.tier);
  return {
    api: "isWebGPUBackend" in renderer.backend ? "WebGPU" : "WebGL 2",
    resize: (width, height) => renderer.setSize(width, height, false),
    setTier: (tier) => {
      setRatio(tier);
      pipeline.dispose();
      pipeline = finish(renderer, scene, camera, tier);
    },
    render: () => { pipeline.render(); },
    dispose: () => { pipeline.dispose(); renderer.dispose(); },
  };
}
