/** Les oiseaux : une bande picore par terre et s'envole quand le héros approche, une autre tourne haut dans le ciel. Règles pures. */
import type { Spot } from "../ground";

export interface Bird { x: number; y: number; z: number; heading: number; /** De 0 (ailes pliées) à 1 (il vole). */ fly: number; /** Taille ; 0 : on ne le voit pas. */ size: number; /** Penché vers le sol pour picorer. */ peck: number }
export const PECKERS = 8, SOARERS = 9;
/** Il a peur à cette distance, vole ce temps-là, puis la bande se repose ailleurs après un moment. */
const SCARE = 5.5, FLIGHT = 5, AWAY = 9, LOST = 70;
/** Où la bande peut se poser autour du héros. */
export interface Field { floor(p: Spot): number; free(p: Spot): boolean; luck(): number }
interface Band { at: Spot; /** Temps depuis l'envol ; `null` : ils sont par terre. */ up: number | null; from: number }

export function openBirds(field: Field): { step(hero: Spot & { y: number }, day: boolean, dt: number): { birds: readonly Bird[]; /** Ils viennent de s'envoler. */ gone: boolean } } {
  let band: Band | null = null, wait = 1, clock = 0;
  const birds: Bird[] = Array.from({ length: PECKERS + SOARERS }, () => ({ x: 0, y: 0, z: 0, heading: 0, fly: 1, size: 0, peck: 0 }));
  const land = (hero: Spot): Band | null => {
    const turn = field.luck() * Math.PI * 2, far = 13 + field.luck() * 9, at = { x: hero.x + Math.sin(turn) * far, z: hero.z + Math.cos(turn) * far };
    return field.free(at) ? { at, up: null, from: 0 } : null;
  };
  const onGround = (b: Bird, i: number, { at }: Band): void => {
    const turn = i * 2.4, far = 0.5 + Math.sqrt(i) * 0.75, beat = clock * 0.7 + i * 1.7, hop = Math.max(0, Math.sin(clock * 5 + i * 2)) * (Math.sin(beat) > 0.6 ? 0.12 : 0);
    b.x = at.x + Math.sin(turn + Math.sin(beat * 0.3) * 0.4) * far;
    b.z = at.z + Math.cos(turn + Math.sin(beat * 0.3) * 0.4) * far;
    b.y = field.floor(b) + hop;
    b.heading = turn * 1.3 + Math.sin(beat * 0.5) * 1.2;
    b.fly = 0;
    b.peck = Math.sin(beat) > 0.1 ? 0 : Math.max(0, Math.sin(clock * 7 + i)) * 0.9;
    b.size = 1;
  };
  const taking = (b: Bird, i: number, { up, from }: Band, dt: number): void => {
    const t = Math.max(0, (up ?? 0) - (i % 4) * 0.08), turn = from + (i / PECKERS - 0.5) * 1.6, speed = Math.min(1, t * 2) * (5 + (i % 3));
    b.heading = turn;
    b.x += Math.sin(turn) * speed * dt;
    b.z += Math.cos(turn) * speed * dt;
    b.y += Math.min(1, t * 3) * (3.4 - t * 0.35) * dt;
    b.fly = Math.min(1, t * 6);
    b.peck = 0;
    b.size = Math.max(0, Math.min(1, (FLIGHT - t) * 1.5));
  };
  const soar = (b: Bird, i: number, hero: Spot & { y: number }, day: boolean): void => {
    const turn = clock * (0.16 + (i % 3) * 0.012) + i * 0.27, r = 26 + (i % 4) * 3.2;
    b.x = hero.x + 9 + Math.sin(turn) * r;
    b.z = hero.z - 14 + Math.cos(turn) * r * 0.8;
    b.y = hero.y + 12 + (i % 5) * 1.3 + Math.sin(clock * 0.6 + i) * 0.9;
    b.heading = turn + Math.PI / 2;
    b.size = day ? 1.35 : 0;
  };
  return {
    step: (hero, day, dt) => {
      clock += dt;
      let gone = false;
      if (band && Math.hypot(band.at.x - hero.x, band.at.z - hero.z) > LOST) band = null;
      if (!band && day && (wait -= dt) <= 0) { band = land(hero); wait = 1; }
      if (band) {
        if (band.up === null && (Math.hypot(band.at.x - hero.x, band.at.z - hero.z) < SCARE || !day)) { band.up = 0; band.from = Math.atan2(band.at.x - hero.x, band.at.z - hero.z); gone = true; }
        if (band.up !== null) band.up += dt;
      }
      const now = band;
      birds.forEach((b, i) => { if (i >= PECKERS) soar(b, i, hero, day); else if (!now) b.size = 0; else if (now.up === null) onGround(b, i, now); else taking(b, i, now, dt); });
      if (band?.up && band.up > FLIGHT + 1) { band = null; wait = AWAY; }
      return { birds, gone };
    },
  };
}
