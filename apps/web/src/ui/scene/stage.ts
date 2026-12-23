/** Dessine la vallée dans un canvas : 30 images par seconde au plus (60 dans le jeu), en pause quand l'écran est caché. */
import { NeutralToneMapping, PCFShadowMap, WebGLRenderer } from "three";
import { setHud } from "./game";
import { enough, firstQuality, nextQuality, type Quality } from "./quality";
import { sceneState } from "./store";
import { buildWorld, type View } from "./world";

/** Ce que le décor utilise du moteur de rendu (remplacé par un double dans les tests). */
export type Painter = Pick<WebGLRenderer, "render" | "setPixelRatio" | "setSize" | "dispose" | "shadowMap">;
export interface StageOptions { hour: number; still: boolean; paint?: (canvas: HTMLCanvasElement) => Painter }

const FRAME_MS = 1000 / 30, GAME_FRAME_MS = 1000 / 60;

export function webgl(canvas: HTMLCanvasElement): Painter {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" });
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  // Le soleil ne bouge pas : les ombres sont calculées une seule fois.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  return renderer;
}

const viewNow = (): View => ({ width: window.innerWidth, height: window.innerHeight, scroll: window.scrollY });

/** Lance le décor et renvoie la fonction qui l'arrête. `still` : une image fixe par lieu (mouvements réduits). */
export function startStage(canvas: HTMLCanvasElement, { hour, still, paint = webgl }: StageOptions): () => void {
  const painter = paint(canvas);
  const world = buildWorld(hour, sceneState());
  let quality: Quality = { ...firstQuality(window.devicePixelRatio || 1), frozen: still };
  let raf = 0, last = 0, frames = 0, spent = 0, drawn = "", warm = 2, where = sceneState().place;
  /** Tout redessiner, ombres comprises (retour d'un contexte WebGL perdu : le système libère parfois la mémoire). */
  const redraw = (): void => {
    drawn = "";
    painter.shadowMap.needsUpdate = true;
  };

  const resize = (): void => {
    painter.setPixelRatio(quality.ratio);
    painter.setSize(window.innerWidth, window.innerHeight, false);
    drawn = "";
  };
  const measure = (ms: number): void => {
    // Premières images d'un lieu : construction et chargement, pas une lenteur.
    if (warm > 0) { warm--; return; }
    spent += ms;
    if (!enough(++frames, spent)) return;
    const next = nextQuality(quality, spent / frames, sceneState().place === "world");
    frames = spent = 0;
    if (next === quality) return;
    quality = next;
    world.lighten(quality.ratio >= 1 ? 1 : quality.ratio >= 0.7 ? 0.6 : 0.3);
    resize();
  };
  /** Figé parce que l'appareil peine, et non parce que l'on demande moins de mouvement. */
  const slow = (): boolean => quality.frozen && !still;
  /** Décor figé : on ne redessine que si l'écran change de lieu ou de taille. */
  const drawStill = (): void => {
    const { place, power } = sceneState();
    const key = `${place}:${power}`;
    if (key === drawn) return;
    drawn = key;
    world.update(60, sceneState(), { ...viewNow(), scroll: 0 });
    painter.render(world.scene, world.camera);
  };
  const tick = (now: number): void => {
    raf = requestAnimationFrame(tick);
    const { place } = sceneState();
    if (now - last < (place === "world" ? GAME_FRAME_MS : FRAME_MS) - 2) return;
    // Écart plafonné : un retour d'arrière-plan ou un chargement ne compte pas comme une lenteur.
    const real = Math.min(1500, now - last), gap = Math.min(100, real);
    last = now;
    if (place !== where) { where = place; warm = 2; frames = spent = 0; }
    if (place === "world" && slow()) setHud({ status: "failed" });
    if (slow() || (place !== "world" && (quality.frozen || place === "hero"))) return drawStill();
    drawn = "";
    world.update(gap / 1000, sceneState(), viewNow());
    painter.render(world.scene, world.camera);
    measure(real);
  };
  const onVisibility = (): void => {
    cancelAnimationFrame(raf);
    warm = 2;
    if (!document.hidden) raf = requestAnimationFrame(tick);
  };

  resize();
  onVisibility();
  window.addEventListener("resize", resize);
  canvas.addEventListener("webglcontextrestored", redraw);
  document.addEventListener("visibilitychange", onVisibility);
  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener("resize", resize);
    canvas.removeEventListener("webglcontextrestored", redraw);
    document.removeEventListener("visibilitychange", onVisibility);
    painter.dispose();
  };
}
