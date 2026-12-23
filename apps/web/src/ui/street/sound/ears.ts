/** Regarde où est le héros et le dit au son : ville ou campagne, pays, nuit, combat, eau toute proche. */
import type { Spot } from "../ground";
import { type StreetHud, streetNow } from "../link";
import { biomeAt, townAt } from "../region/land";
import type { Cast } from "../roster";
import { isNight } from "../tale/story";
import { hear, quiet, tread } from "./scape";
import { floorOf, type Scene } from "./score";

/** On regarde le pays deux fois par seconde ; l'eau s'entend à cette distance. */
const LOOK = 0.5, SHORE = 16;
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

const inWater = ({ town }: Cast, at: Spot): boolean => AROUND.some(([x, z]) => { const p = { x: at.x + x * SHORE, z: at.z + z * SHORE }, land = town.wide; return Boolean(land && !land.inside(p) && land.height(p) < land.water(p)); });
export function sceneAt(cast: Cast, at: Spot, { save, foe }: StreetHud): Scene {
  return { biome: biomeAt(at), town: townAt(at) >= 0, night: isNight(save, at), fight: foe !== null, sea: inWater(cast, at) };
}
export interface Ears { listen(at: Spot, dt: number): void; /** Le héros pose le pied. */ step(at: Spot): void }
export function openEars(cast: Cast): Ears {
  let scene: Scene | null = null, wait = 0;
  return {
    listen: (at, dt) => {
      const hud = streetNow();
      if (!hud.playing) { if (scene) quiet(); scene = null; return; }
      wait -= dt;
      if (!scene || wait <= 0) { scene = sceneAt(cast, at, hud); wait = LOOK; }
      hear({ ...scene, fight: hud.foe !== null }, dt);
    },
    step: (at) => tread(floorOf(biomeAt(at), cast.town.wide?.inside(at) ?? true)),
  };
}
