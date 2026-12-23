/** Ce que font les habitants quand personne ne leur parle : chacun son métier, à son rythme. Aucun rendu ici. */
import type { Folk } from "./crowd";
import type { Npc } from "./missions";

const REST = "Idle_Loop", WORK = "Interact", KNEEL = "Fixing_Kneeling", CHAT = "Idle_Talking_Loop", DANCE = "Dance_Loop";
/** Occupations qui se suivent en boucle, une par BEAT secondes. */
const CHORES: Partial<Record<Npc, readonly string[]>> = {
  gardener: [KNEEL, KNEEL, REST], smith: [WORK, WORK, REST, WORK], seller: [REST, WORK, CHAT], baker: [WORK, CHAT, REST], captain: [KNEEL, REST, WORK], woodman: [KNEEL, REST, REST],
  lampist: [WORK, REST], witch: [WORK, WORK, REST], ranger: [REST, KNEEL, REST], rosalie: [KNEEL, WORK, REST], basile: [DANCE, REST], berta: [WORK, REST, WORK], mayor: [CHAT, REST],
};
const USUAL = [REST, REST, WORK] as const, BEAT = 6;
/** Le mouvement du moment ; quand le héros approche (`near`), on pose tout pour l'accueillir. */
export function choreOf({ id, move, pace = 0 }: Pick<Folk, "id" | "move" | "pace">, clock: number, near: boolean): string {
  if (near) return pace >= 2 ? DANCE : REST;
  const list = CHORES[id] ?? (move === REST ? USUAL : [move]), shift = id.length * 1.7 + id.charCodeAt(0) * 0.37;
  return list[Math.floor((clock + shift) / BEAT) % list.length] ?? move;
}
