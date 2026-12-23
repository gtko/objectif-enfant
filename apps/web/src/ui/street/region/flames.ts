/** Les Flammes du royaume : chacune s'éteint et se rallume avec l'histoire. */
import { Group, type Material, Mesh } from "three/webgpu";
import { fireParts } from "../fire";
import type { Matter } from "../matter";
import { PLACES } from "../tale/places";
import { TOWNS } from "./atlas";
import type { Land } from "./land";

export interface Flames { root: Group; /** Flammes allumées, par nom de ville. */ light(lit: readonly string[] | "all"): void; step(dt: number): void }
const LIFT = 2.05, SIZE = 2.6;
export function castFlames(land: Land, matter: Matter): Flames {
  const root = new Group(), fires = [{ id: "valdore", at: PLACES.flamme as { x: number; z: number } }, ...TOWNS.filter((t) => t.houses.length && t.level % 2 === 0).map((t) => ({ id: t.id as string, at: t.at }))].map(({ id, at }) => {
    const fire = new Group();
    fire.add(...fireParts().map((part) => new Mesh(part.geometry, matter((part.material as Material).name))));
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
