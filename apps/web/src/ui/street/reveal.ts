/** Montre un nouveau décor morceau par morceau : préparer des centaines d'objets d'un coup figerait l'image. */
import type { Object3D } from "three/webgpu";

export interface Reveal { /** Cache tout ce qui se dessine sous `root`, puis le rend petit à petit. */ add(root: Object3D): void; /** Montre les suivants ; rend ce qu'il reste à montrer. */ step(): number }
/** `most` : objets montrés à chaque image. */
export function openReveal(most: number): Reveal {
  const queue: Object3D[] = [];
  let shown: { o: Object3D; culled: boolean }[] = [];
  return {
    add: (root) => root.traverse((o) => { if ("isMesh" in o && o.visible) { o.visible = false; queue.push(o); } }),
    step: () => {
      for (const { o, culled } of shown) o.frustumCulled = culled;
      // Dessiné une fois même derrière la caméra : son programme graphique sera prêt quand on se retournera.
      shown = queue.splice(0, most).map((o) => ({ o, culled: o.frustumCulled }));
      for (const { o } of shown) { o.visible = true; o.frustumCulled = false; }
      return queue.length + shown.length;
    },
  };
}
