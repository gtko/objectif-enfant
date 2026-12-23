/** La canne à pêche dans les mains du héros, le temps d'une partie. */
import type { Group, Scene } from "three/webgpu";
import type { Matter } from "../matter";
import { castAngler } from "../recolte/cast";
import type { Catch } from "../recolte/fishing";

export interface Footing { x: number; y: number; z: number; /** Vers l'eau. */ heading: number; /** Hauteur de l'eau sous ses pieds. */ drop: number }
export interface Angler { show(line: Catch | null, foot: Footing | null, dt: number): void }
export function openAngler(scene: Scene, models: Group, matter: Matter): Angler {
  let rod: ReturnType<typeof castAngler> | null = null;
  return {
    show: (line, foot, dt) => {
      if (!foot) { rod?.root.removeFromParent(); rod = null; return; }
      if (!rod) {
        rod = castAngler(models, matter, foot.drop);
        rod.root.position.set(foot.x, foot.y, foot.z);
        rod.root.rotation.y = foot.heading;
        scene.add(rod.root);
      }
      rod.show(line, dt);
    },
  };
}
