/** La bouche du modèle : la voix enregistrée ouvre la mâchoire et façonne les vraies lèvres du visage. */
import type { Mesh, Object3D } from "three/webgpu";
import type { Lips } from "./voice";

/** Formes préparées dans le fichier du personnage, dans cet ordre. */
const JAW = 0, ROUND = 1, WIDE = 2;
export interface Mouth { /** Lèvres voulues ; `null` : bouche au repos. */ move(lips: Lips | null, dt: number): void }

/** Ouverture de la mâchoire selon la forme des lèvres : « ou », « a », « i ». */
const DROP = [0.7, 1, 0.75] as const;
function shapeOf(lips: Lips | null): number[] {
  if (!lips) return [0, 0, 0];
  const { open, shape } = lips, shaped = Math.min(1, open * 1.6);
  return [open * (DROP[shape] ?? 1), shape === 0 ? shaped : 0, shape === 2 ? shaped : 0];
}
/** Visage, intérieur de la bouche et barbe bougent ensemble. */
const facesOf = (body: Object3D): number[][] => {
  const found: number[][] = [];
  body.traverse((o) => { const { morphTargetInfluences: shapes } = o as Mesh; if (shapes?.length === 3) found.push(shapes); });
  return found;
};

export function castMouth(body: Object3D): Mouth {
  const faces = facesOf(body), now = [0, 0, 0];
  return {
    move: (lips, dt) => {
      const want = shapeOf(lips), t = 1 - Math.exp(-dt * 20);
      for (const k of [JAW, ROUND, WIDE]) now[k] = (now[k] ?? 0) + ((want[k] ?? 0) - (now[k] ?? 0)) * t;
      for (const shapes of faces) now.forEach((v, k) => { shapes[k] = v; });
    },
  };
}
