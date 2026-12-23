/** Aide à l'orientation : où aller, dans quelle direction, à quelle distance. Aucun affichage ici. */
import { indoors, pushOut, type Spot, toWorld, type Town, walkable } from "./ground";
import type { Beast } from "./hunt";
import { NAMES, type Npc } from "./missions";
import { huntOf, missionOf, type Save } from "./quest";

/** Dans les murs de Valdoré, ou dans la campagne. */
export type Place = "town" | "wild";
/** Juste dehors et juste dedans, de part et d'autre de la grande porte. */
export const ARCH: Spot = { x: 0, z: 30 }, PORCH: Spot = { x: 0, z: 22 };
/** Repaires des deux premières chasses. */
export const DENS = { slime: { x: -34, z: 116, r: 14 }, boar: { x: 104, z: 66, r: 16 } } as const;
export interface World { place: Place; folks: readonly { id: Npc; at: Spot }[]; beasts: readonly Beast[]; /** Objet posé par terre. */ item: Spot | null }
export interface Target { kind: "npc" | "item" | "place" | "beast"; at: Spot; /** Hauteur de la flèche. */ top: number }

const TOPS: Readonly<Partial<Record<Npc, number>>> = { colin: 1.7, lison: 1.7, mage: 2.65, hunter: 2.35 };
const personOf = (world: World, id: Npc): Target | null => {
  const folk = world.folks.find((f) => f.id === id);
  return folk ? { kind: "npc", at: folk.at, top: TOPS[id] ?? 2.25 } : null;
};
const near = (list: readonly Beast[], hero: Spot): Beast | undefined => [...list].filter((b) => b.mode !== "gone").sort((a, b) => Math.hypot(a.at.x - hero.x, a.at.z - hero.z) - Math.hypot(b.at.x - hero.x, b.at.z - hero.z))[0];

export function targetOf(save: Save, world: World, hero: Spot): Target | null {
  const fighting = save.track === "hunt" && save.prey === "fight";
  if (fighting) {
    const beast = near(world.beasts, hero);
    return beast ? { kind: "beast", at: beast.at, top: beast.kind === "boar" ? 2.3 : 1.75 } : { kind: "place", at: DENS[huntOf(save).beast], top: 3 };
  }
  if (save.track === "hunt") return personOf(world, "hunter");
  if (save.step === "fetch" && world.item) return { kind: "item", at: world.item, top: 1.25 };
  const { from, to } = missionOf(save);
  return personOf(world, save.step === "carry" ? to : from);
}

/** Point à viser d'abord : la porte de la boulangerie, ou celle de la ville, quand un mur sépare du but. */
export function wayTo(town: Town, hero: Spot, goal: Spot): Spot {
  if (indoors(town, hero) !== indoors(town, goal)) return toWorld(town.bakery, { x: 1, z: indoors(town, hero) ? 4.6 : 3.4 });
  const from = town.wide?.inside(hero) ?? true, to = town.wide?.inside(goal) ?? true;
  if (from === to) return goal;
  return from ? ARCH : Math.hypot(hero.x - ARCH.x, hero.z - ARCH.z) < 5 || Math.abs(hero.x) < 2.5 && hero.z < ARCH.z ? PORCH : ARCH;
}
/** Angle du but par rapport au regard, de -π à π ; 0 = tout droit, positif = à droite. */
export function bearing(from: Spot, yaw: number, to: Spot): number {
  const ahead = yaw + Math.PI, way = Math.atan2(to.x - from.x, to.z - from.z);
  return Math.atan2(Math.sin(ahead - way), Math.cos(ahead - way));
}

export function goalText(save: Save, place: Place): string {
  const mission = missionOf(save), hunt = huntOf(save);
  if (save.track === "hunt") {
    if (save.prey === "ask") return "Va voir Gontran le chasseur";
    if (save.prey === "back") return place === "wild" ? "Bravo ! Rentre à Valdoré" : "Retourne voir Gontran le chasseur";
    if (place === "town") return "Passe la grande porte";
    return hunt.beast === "slime" ? `Chasse les gelées : ${save.kills} sur ${hunt.count}` : "Bats le sanglier de mousse";
  }
  if (save.step === "ask") return `Va parler à ${NAMES[mission.from]}`;
  return save.step === "fetch" ? `Ramasse : ${mission.item}` : `Apporte ${mission.item} à ${NAMES[mission.to]}`;
}

/** Où poser l'objet à livrer : au sol, à deux pas de l'habitant, jamais dans un mur. */
export function dropSpot(town: Town, at: Spot): Spot {
  const inside = indoors(town, at);
  for (const far of [2, 2.6, 1.5]) {
    for (let i = 0; i < 10; i++) {
      const turn = 0.6 + i * 2.4, p = { x: at.x + Math.sin(turn) * far, z: at.z + Math.cos(turn) * far }, free = pushOut(town.boxes, p);
      if (free.x === p.x && free.z === p.z && walkable(town, p) && indoors(town, p) === inside) return p;
    }
  }
  return at;
}

/** Position sur la mini-carte tournante, en fraction du rayon ; ce qui est trop loin reste au bord. */
export function onRadar(from: Spot, yaw: number, p: Spot, range: number): { x: number; y: number; edge: boolean } {
  const dx = p.x - from.x, dz = p.z - from.z, c = Math.cos(yaw), s = Math.sin(yaw), x = (dx * c - dz * s) / range, y = (dx * s + dz * c) / range, far = Math.hypot(x, y);
  return far > 0.88 ? { x: (x / far) * 0.88, y: (y / far) * 0.88, edge: true } : { x, y, edge: false };
}
