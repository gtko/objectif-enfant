/** Aide à l'orientation : où aller, dans quelle direction, à quelle distance. Aucun affichage ici. */
import { type Beast, traitsOf } from "./bestiaire/rules";
import { bossOf, type SpeciesId, speciesOf } from "./bestiaire/species";
import { indoors, pushOut, type Spot, toWorld, type Town, walkable } from "./ground";
import { stalks } from "./late/giant";
import { climbs, floorNow, GRAND } from "./late/tower";
import { type Mission, NAMES, type Npc } from "./missions";
import { errandOf, huntOf, missionOf, progressOf, type Save } from "./quest";
import { resourceOf } from "./recolte/catalogue";
import type { Chore } from "./tale/chapters";
import { PLACE_NAMES, PLACES } from "./tale/places";
import { choreNow, isChore, stepNow } from "./tale/story";
import { LENDERS, missingChore, TOOLS, type ToolId } from "./tools/tools";

/** Dans les murs de Valdoré, ou dans la campagne. */
export type Place = "town" | "wild";
/** Juste dehors et juste dedans, de part et d'autre de la grande porte. */
export const ARCH: Spot = { x: 0, z: 30 }, PORCH: Spot = { x: 0, z: 22 };
export interface World {
  place: Place; folks: readonly { id: Npc; at: Spot }[]; beasts: readonly Beast[]; /** Objet posé par terre. */ item: Spot | null;
  /** Où trouver le plus près d'ici une plante mûre, un troupeau, une rive. */
  plant(id: string, from: Spot): Spot | null; herd(id: SpeciesId, from: Spot): Spot | null; shore(from: Spot): Spot;
}
export interface Target { kind: "npc" | "item" | "place" | "beast"; at: Spot; /** Hauteur de la flèche. */ top: number }

const TOPS: Readonly<Partial<Record<Npc, number>>> = { colin: 1.7, lison: 1.7, nino: 1.7, pipo: 1.65, basile: 1.6, malik: 1.65, titouan: 1.6, witch: 2.6, mage: 2.65, hunter: 2.35 };
const personOf = (world: World, id: Npc): Target | null => {
  const folk = world.folks.find((f) => f.id === id);
  return folk ? { kind: "npc", at: folk.at, top: TOPS[id] ?? 2.25 } : null;
};
const spotOf = (at: Spot | null, kind: "item" | "place", top: number): Target | null => at && { kind, at, top };
/** La bête la plus proche parmi celles que l'on cherche. */
function preyOf(world: World, hero: Spot, wanted: (b: Beast) => boolean): Target | null {
  const far = (b: Beast): number => Math.hypot(b.at.x - hero.x, b.at.z - hero.z), [beast] = world.beasts.filter((b) => b.mode !== "gone" && wanted(b)).sort((a, b) => far(a) - far(b));
  return beast ? { kind: "beast", at: beast.at, top: 1.2 + traitsOf(beast).size * 1.9 } : null;
}
function choreSpot(chore: Chore, world: World, hero: Spot): Target | null {
  if (chore.do === "fish") return spotOf(world.shore(hero), "place", 2.4);
  if (chore.do === "gather") return spotOf(world.plant(chore.id, hero), "item", 1.5);
  return preyOf(world, hero, (b) => b.id === chore.id && !b.boss) ?? spotOf(world.herd(chore.id, hero), "place", 3);
}
function taleSpot(save: Save, world: World, hero: Spot): Target | null {
  const step = stepNow(save);
  if (!step || step.do === "scene") return null;
  if (step.do === "talk") return personOf(world, step.who);
  if (step.do === "go") return spotOf(PLACES[step.place], "place", 4.6);
  return isChore(step) ? choreSpot(step, world, hero) : preyOf(world, hero, (b) => b.boss !== undefined) ?? spotOf(PLACES[step.place], "place", 3);
}
export const huntChore = (save: Save): Chore => { const { beast, count } = huntOf(save); return { do: "beat", id: beast, count }; };
/** La forge la plus proche, quand il manque un outil. */
function forge(world: World, hero: Spot): Target | null {
  const far = ({ at }: Target): number => Math.hypot(at.x - hero.x, at.z - hero.z);
  return LENDERS.flatMap((id) => personOf(world, id) ?? []).sort((a, b) => far(a) - far(b))[0] ?? null;
}
export function targetOf(save: Save, world: World, hero: Spot): Target | null {
  if (missingChore(save, choreNow(save))) return forge(world, hero);
  if (save.track === "tale" && stepNow(save)) return taleSpot(save, world, hero);
  const giant = stalks(save);
  if (giant) return preyOf(world, hero, (b) => b.most !== undefined) ?? spotOf(PLACES[giant.place], "place", 4.6);
  if (climbs(save)) return preyOf(world, hero, (b) => b.most !== undefined) ?? spotOf(PLACES.trone, "place", 4.6);
  if (save.track === "hunt") return save.prey === "fight" ? choreSpot(huntChore(save), world, hero) : personOf(world, "hunter");
  if (save.step === "need") return choreSpot(errandOf(save).chore, world, hero);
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

const low = (name: string): string => name.replace(/^L/, "l");
/** Les consignes, en une phrase courte que l'on peut aussi écouter. */
export const ORDERS = {
  talk: (who: Npc): string => `Va parler à ${NAMES[who]}`,
  go: (place: keyof typeof PLACE_NAMES): string => `Va jusqu'à ${PLACE_NAMES[place]}`.replace("à le ", "au ").replace("à les ", "aux "),
  beat: (boss: string): string => `Bats ${low(boss)}`,
  giant: (boss: string): string => `Géant de la semaine : ${low(boss)}`,
  fetch: ({ item, from }: Pick<Mission, "item" | "from">): string => `Va chercher ${item} chez ${NAMES[from]}`,
  carry: ({ item, to }: Pick<Mission, "item" | "to">): string => `Apporte ${item} à ${NAMES[to]}`,
  tool: (id: ToolId): string => `Va chercher ${TOOLS[id].name} à la forge`,
  hunter: "Va voir Gontran le chasseur", home: "Bravo ! Rentre à Valdoré", back: "Retourne voir Gontran le chasseur",
} as const;
export const choreText = (chore: Chore, done: number, save: Save): string => {
  const count = `${chore.do === "gather" ? progressOf(chore, done, save.bag) : done} sur ${chore.count}`;
  if (chore.do === "fish") return `Pêche au bord de l'eau : ${count}`;
  return chore.do === "gather" ? `Récolte des ${resourceOf(chore.id)?.many ?? chore.id} : ${count}` : `Chasse, ${speciesOf(chore.id).name} : ${count}`;
};
function taleText(save: Save): string {
  const step = stepNow(save);
  if (!step || step.do === "scene") return "";
  if (step.do === "talk") return ORDERS.talk(step.who);
  if (step.do === "go") return ORDERS.go(step.place);
  return isChore(step) ? choreText(step, save.tally, save) : ORDERS.beat(bossOf(step.id)?.name ?? "");
}
export function goalText(save: Save, place: Place): string {
  const mission = missionOf(save), tool = missingChore(save, choreNow(save));
  if (tool) return ORDERS.tool(tool);
  if (save.track === "tale" && stepNow(save)) return taleText(save);
  const giant = stalks(save);
  if (giant) return ORDERS.giant(giant.boss.name);
  if (climbs(save)) return `Tour des nuages, étage ${floorNow(save)} : ${floorNow(save) % GRAND === 0 ? "bats le grand monstre" : "bats tous les gardiens"}`;
  if (save.track === "hunt") {
    if (save.prey === "ask") return ORDERS.hunter;
    return save.prey === "fight" ? choreText(huntChore(save), save.kills, save) : place === "wild" ? ORDERS.home : ORDERS.back;
  }
  if (save.step === "need") return choreText(errandOf(save).chore, save.chore, save);
  if (save.step === "ask") return ORDERS.talk(mission.from);
  return save.step === "fetch" ? ORDERS.fetch(mission) : ORDERS.carry(mission);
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
