/** Petits bruits de la récolte et de la pêche. Comme le reste du son, ils ne provoquent jamais d'erreur. */
import { muted } from "../../scene/sound";

export type Tick = "boule" | "touche" | "plouf" | "prise" | "cueille";
export function tick(name: Tick, volume = 0.5): void {
  if (muted() || typeof Audio === "undefined") return;
  const sound = new Audio(`/rue/son/${name}.mp3`);
  sound.volume = volume;
  sound.play()?.catch(() => undefined);
}
