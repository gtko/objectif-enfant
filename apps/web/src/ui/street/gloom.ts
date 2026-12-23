/** La Grisaille : part de gris dans l'image, de 0 à 1. Partagée entre le jeu, qui la règle, et le moteur, qui l'affiche. */
import { uniform } from "three/tsl";

export const gloom = uniform(0);
/** La nuit, de 0 à 1 : tout s'assombrit et bleuit, sauf les lumières. */
export const dusk = uniform(0);
export function darken(want: number, dt: number): void { dusk.value += (want - dusk.value) * Math.min(1, dt * 1.4); }
/** Pendant le jeu, on garde assez de couleurs pour que tout reste lisible ; dans la cinématique, elle est plus forte. */
export const DULL = { play: 0.5, scene: 0.85 } as const;
export function sink(want: number, dt: number): void { gloom.value += (want - gloom.value) * Math.min(1, dt * 0.9); }
