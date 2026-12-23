/** Charge la scène 3D seulement quand l'enfant ouvre son héros : le reste de l'app n'attend pas three. */
import type { HeroStage } from "./stage";

export async function loadStage(canvas: HTMLCanvasElement): Promise<HeroStage> {
  const { HeroStage: Stage } = await import("./stage");
  return new Stage(canvas, { calm: window.matchMedia("(prefers-reduced-motion: reduce)").matches });
}
