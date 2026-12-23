/** Les Flammes du royaume : chacune s'éteint et se rallume avec l'histoire. */
import { Group, Mesh } from "three/webgpu";
import type { Matter } from "../matter";
import { PLACES } from "../tale/places";
import { TOWNS } from "./atlas";
import type { PartsOf } from "./hamlet";
import type { Land } from "./land";

export interface Flames { root: Group; /** Flammes allumées, par nom de ville. */ light(lit: readonly string[] | "all"): void; step(dt: number): void }
const LIFT = 2.05, SIZE = 2.6;
export function castFlames(land: Land, parts: PartsOf, matter: Matter): Flames {
  const root = new Group(), fires = [{ id: "valdore", at: PLACES.flamme as { x: number; z: number } }, ...TOWNS.filter((t) => t.houses.length && t.level % 2 === 0).map((t) => ({ id: t.id as string, at: t.at }))].map(({ id, at }) => {
    const fire = new Group();
    for (const part of parts("flame")) { const m = new Mesh(part.geometry, matter("MI_Flame", { shade: true })); m.applyMatrix4(part.matrixWorld); fire.add(m); }
    fire.position.set(at.x, land.height(at) + LIFT, at.z);
    root.add(fire);
    return { id, fire, size: 1 };
  });
  let lit: readonly string[] | "all" = "all";
  return {
    root,
    light: (next) => { lit = next; },
    step: (dt) => {
      for (const f of fires) {
        f.size += ((lit === "all" || lit.includes(f.id) ? 1 : 0) - f.size) * Math.min(1, dt * 3);
        f.fire.visible = f.size > 0.02;
        f.fire.scale.setScalar(Math.max(0.001, f.size) * SIZE);
      }
    },
  };
}
