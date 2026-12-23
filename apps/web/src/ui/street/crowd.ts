/** Qui est où dans la rue, et comment chacun se déplace. Aucun rendu ici. */
import { type Spot, toWorld, type Town } from "./ground";
import type { Who } from "./assets";
import type { Npc } from "./missions";
import { townOf } from "./region/atlas";
import { PLACES } from "./tale/places";

export interface Folk {
  id: Npc;
  body: Who;
  at: Spot;
  /** Direction du regard, en radians. */
  heading: number;
  /** Mouvement sur place. */
  move: string;
  size: number;
  /** Grossissement de la tête : les enfants ont une plus grosse tête. */
  head: number;
  cloth?: number; hair?: number;
  /** Chapeau posé sur la tête. */
  hat?: string;
  /** Chemin parcouru en boucle. */
  path?: readonly Spot[];
  pace?: number;
}
const RAD = Math.PI / 180;
const ring = (r: number, turns: number, { x, z }: Spot = { x: 0, z: -24 }): Spot[] => Array.from({ length: turns }, (_, i) => ({ x: x + Math.sin((i / turns) * 2 * Math.PI) * r, z: z + Math.cos((i / turns) * 2 * Math.PI) * r }));

/** Ceux qui vivent loin de Valdoré : sur le port et au moulin, puis dans la forêt, dans le marais, dans le désert et dans la montagne. */
function farFolk(): Folk[] {
  const port = townOf("mouette").at, { moulin, chenevert, lanterne, pontbrume, roseline, hutte, oasis, campement, soleilune, caillou, givre } = PLACES;
  return [
    { id: "captain", body: "smith", at: { x: port.x - 3.6, z: port.z + 5.6 }, heading: 150 * RAD, move: "Idle_Loop", size: 1.06, head: 1.12, cloth: 0x2f62b0, hair: 0xf0ece6 },
    { id: "miller", body: "seller", at: { x: moulin.x + 1.6, z: moulin.z - 1.4 }, heading: 20 * RAD, move: "Idle_Loop", size: 0.96, head: 1.16, cloth: 0xfff0cc, hair: 0xb8501e },
    { id: "nino", body: "smith", at: { x: port.x + 4.6, z: port.z }, heading: 0, move: "Idle_Loop", size: 0.66, head: 1.38, cloth: 0xe85a4a, hair: 0x2a1c16, pace: 2, path: ring(4.8, 16, port) },
    { id: "woodman", body: "smith", at: { x: chenevert.x - 4.4, z: chenevert.z + 4.6 }, heading: 140 * RAD, move: "Idle_Loop", size: 1.12, head: 1.1, cloth: 0xb0402c, hair: 0x8a4a20 },
    { id: "ranger", body: "walker", at: { x: chenevert.x + 5, z: chenevert.z + 3.6 }, heading: -120 * RAD, move: "Idle_Loop", size: 0.97, head: 1.15, cloth: 0x5fae5a, hair: 0xe8d08a },
    { id: "mamie", body: "seller", at: { x: lanterne.x - 4.6, z: lanterne.z + 4.4 }, heading: 140 * RAD, move: "Idle_Loop", size: 0.86, head: 1.2, cloth: 0xc89adf, hair: 0xf2eeee },
    { id: "lampist", body: "baker", at: { x: lanterne.x + 5, z: lanterne.z + 3.4 }, heading: -120 * RAD, move: "Interact", size: 1, head: 1.14, cloth: 0xf2b43a, hair: 0x4a3020 },
    { id: "pipo", body: "smith", at: { x: lanterne.x + 5.2, z: lanterne.z }, heading: 0, move: "Idle_Loop", size: 0.62, head: 1.42, cloth: 0x6fd0c0, hair: 0xc8783a, pace: 2, path: ring(5.2, 16, lanterne) },
    { id: "keeper", body: "baker", at: { x: pontbrume.x - 4.6, z: pontbrume.z + 4.4 }, heading: 140 * RAD, move: "Idle_Loop", size: 1.05, head: 1.12, cloth: 0x3f8f8a, hair: 0xd0ccc4 },
    { id: "ondine", body: "walker", at: { x: pontbrume.x + 4.8, z: pontbrume.z + 3.6 }, heading: -120 * RAD, move: "Idle_Loop", size: 0.86, head: 1.22, cloth: 0x58b0f0, hair: 0x1e2430 },
    { id: "rosalie", body: "seller", at: { x: roseline.x - 4.6, z: roseline.z + 4.4 }, heading: 140 * RAD, move: "Idle_Loop", size: 0.98, head: 1.15, cloth: 0xf08ab0, hair: 0xb0683a },
    { id: "basile", body: "smith", at: { x: roseline.x + 4.6, z: roseline.z + 3.8 }, heading: -130 * RAD, move: "Idle_Loop", size: 0.6, head: 1.44, cloth: 0xf0d060, hair: 0xe09040 },
    { id: "witch", body: "walker", at: { x: hutte.x - 1.8, z: hutte.z + 1.6 }, heading: 180 * RAD, move: "Interact", size: 1, head: 1.14, cloth: 0x6a4a9a, hair: 0x9ad070, hat: "hat-mage" },
    { id: "zahra", body: "seller", at: { x: oasis.x - 4.6, z: oasis.z + 4.4 }, heading: 140 * RAD, move: "Idle_Loop", size: 1, head: 1.14, cloth: 0xf0803a, hair: 0x241810 },
    { id: "malik", body: "smith", at: { x: oasis.x + 5, z: oasis.z }, heading: 0, move: "Idle_Loop", size: 0.64, head: 1.4, cloth: 0x3ac0c8, hair: 0x201410, pace: 2, path: ring(5, 16, oasis) },
    { id: "tarek", body: "baker", at: { x: campement.x - 1.9, z: campement.z + 1.6 }, heading: 150 * RAD, move: "Idle_Loop", size: 1.05, head: 1.12, cloth: 0x4a5ac8, hair: 0x2a1c14 },
    { id: "idris", body: "baker", at: { x: soleilune.x - 4.6, z: soleilune.z + 4.4 }, heading: 140 * RAD, move: "Interact", size: 0.95, head: 1.18, cloth: 0xe8d8a8, hair: 0xe8e8ec },
    { id: "noor", body: "walker", at: { x: soleilune.x + 4.8, z: soleilune.z + 3.6 }, heading: -120 * RAD, move: "Idle_Loop", size: 0.96, head: 1.16, cloth: 0x4a4ab8, hair: 0x181420 },
    { id: "berta", body: "seller", at: { x: caillou.x - 4.6, z: caillou.z + 4.4 }, heading: 140 * RAD, move: "Interact", size: 1.08, head: 1.1, cloth: 0xc0583a, hair: 0xc84a28 },
    { id: "anselme", body: "baker", at: { x: caillou.x + 4.8, z: caillou.z + 3.6 }, heading: -120 * RAD, move: "Idle_Loop", size: 0.98, head: 1.15, cloth: 0xd8cdb4, hair: 0x9a8468 },
    { id: "olga", body: "walker", at: { x: givre.x - 4.6, z: givre.z + 4.4 }, heading: 140 * RAD, move: "Idle_Loop", size: 1.04, head: 1.12, cloth: 0xd84a5a, hair: 0xf0dca0 },
    { id: "titouan", body: "smith", at: { x: givre.x + 5, z: givre.z }, heading: 0, move: "Idle_Loop", size: 0.6, head: 1.42, cloth: 0x4a8ae0, hair: 0xe07a30, pace: 2, path: ring(5, 16, givre) },
  ];
}
/** Tous les habitants. Les corps sont partagés : tenue, cheveux, taille et couleurs changent. */
export function folkOf(town: Town): Folk[] {
  const spot = (x: number, z: number): Spot => ({ x, z }), round = ring(3.3, 16);
  return [
    { id: "baker", body: "baker", at: toWorld(town.bakery, { x: -0.5, z: -0.75 }), heading: town.bakery.turn, move: "Idle_Talking_Loop", size: 1, head: 1.14, cloth: 0xfff4e0, hair: 0x9a5a2c },
    { id: "seller", body: "seller", at: spot(3.7, 6.1), heading: -80 * RAD, move: "Idle_Loop", size: 0.94, head: 1.16, cloth: 0xffd0c0, hair: 0xd9803a },
    { id: "smith", body: "smith", at: spot(3.7, -1.3), heading: 105 * RAD, move: "Interact", size: 1.04, head: 1.1, cloth: 0xb9c4d8, hair: 0x3a2c26 },
    { id: "mage", body: "walker", at: spot(-3.2, -2.1), heading: 85 * RAD, move: "Idle_Loop", size: 0.98, head: 1.15, cloth: 0x8a5ae0, hair: 0xd8dcf0, hat: "hat-mage" },
    { id: "hunter", body: "hero", at: spot(-2.9, 20.4), heading: 150 * RAD, move: "Idle_Loop", size: 1.05, head: 1.1, cloth: 0x5f7a34, hair: 0x4a2f1c },
    { id: "mayor", body: "baker", at: spot(-2.4, -28.6), heading: 5 * RAD, move: "Idle_Talking_Loop", size: 0.98, head: 1.18, cloth: 0xd8455a, hair: 0xe8e4e0 },
    { id: "gardener", body: "seller", at: spot(4.1, -26.4), heading: -40 * RAD, move: "Idle_Loop", size: 0.93, head: 1.16, cloth: 0x9ade6a, hair: 0x6a3a1c },
    { id: "lady", body: "walker", at: spot(-1.8, 14), heading: 0, move: "Idle_Loop", size: 0.95, head: 1.15, cloth: 0xc4b0ff, hair: 0x5a3320, pace: 1.1, path: [spot(-1.9, 16), spot(-1.9, 2), spot(-2.2, -11), spot(-1.4, 2), spot(-1.2, 14)] },
    { id: "weaver", body: "seller", at: spot(1.4, -9), heading: 0, move: "Idle_Loop", size: 0.92, head: 1.16, cloth: 0x7ad8c8, hair: 0x2e2220, pace: 1, path: [spot(1.4, -12), spot(1.9, 8), spot(1.2, 16), spot(1.6, 6)] },
    { id: "lison", body: "walker", at: spot(3.3, -24), heading: 0, move: "Idle_Loop", size: 0.66, head: 1.38, cloth: 0xffc070, hair: 0xe0a050, pace: 2.2, path: round },
    { id: "colin", body: "smith", at: spot(-3.3, -24), heading: 0, move: "Idle_Loop", size: 0.68, head: 1.38, cloth: 0x8fd0ff, hair: 0x4a2c1a, pace: 2.2, path: [...round.slice(8), ...round.slice(0, 8)] },
    ...farFolk(),
  ];
}

export interface Walk { at: Spot; heading: number; next: number }
const turnTo = (from: number, to: number, t: number): number => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * t;
export const facing = (from: Spot, to: Spot): number => Math.atan2(to.x - from.x, to.z - from.z);

/** Avance sur le chemin ; s'arrête et regarde le héros quand il est tout près. */
export function stroll(folk: Folk, walk: Walk, hero: Spot, dt: number): { walk: Walk; moving: boolean } {
  const away = Math.hypot(hero.x - walk.at.x, hero.z - walk.at.z);
  if (away < 2) return { walk: { ...walk, heading: turnTo(walk.heading, facing(walk.at, hero), Math.min(1, dt * 6)) }, moving: false };
  const goal = folk.path?.[walk.next];
  if (!goal) return { walk: { ...walk, heading: turnTo(walk.heading, away < 3 && folk.id !== "smith" ? facing(walk.at, hero) : folk.heading, Math.min(1, dt * 4)) }, moving: false };
  const left = Math.hypot(goal.x - walk.at.x, goal.z - walk.at.z), heading = turnTo(walk.heading, facing(walk.at, goal), Math.min(1, dt * 5)), step = (folk.pace ?? 1) * dt;
  const next = left < 0.6 ? (walk.next + 1) % (folk.path?.length ?? 1) : walk.next;
  return { walk: { at: { x: walk.at.x + Math.sin(heading) * step, z: walk.at.z + Math.cos(heading) * step }, heading, next }, moving: true };
}

/** L'habitant à qui parler : le plus proche, à moins de deux mètres et demi. */
export function nearest<T extends string>(folks: readonly { id: T; at: Spot }[], hero: Spot): T | null {
  const [best] = folks.map((f) => ({ id: f.id, d: Math.hypot(f.at.x - hero.x, f.at.z - hero.z) })).filter((f) => f.d < 2.5).sort((a, b) => a.d - b.d);
  return best?.id ?? null;
}
