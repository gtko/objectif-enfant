/** Les coffres étoilés de Mélusine : une surprise contre des écus gagnés en jouant. Chances affichées, objet rare garanti, doublons utiles. Règles pures. */
import type { Save } from "../quest";
import { type Good, GOODS } from "../shop";

export const CHEST_PRICE = 30;
/** Chance d'un objet rare, et nombre de coffres au bout desquels il est certain. */
export const RARE = 0.15, SURE = 10;
/** Un doublon devient de la poussière d'étoile ; assez de poussière, et l'on choisit. */
export const DUST = { common: 1, rare: 5 } as const, WISH = 10;
export type Rarity = keyof typeof DUST;

export const SURPRISES: readonly Good[] = GOODS.filter((good) => good.chest);
export const missing = (save: Save): Good[] => SURPRISES.filter((good) => !save.owned.includes(good.id));
export const canOpen = (save: Save): boolean => save.coins >= CHEST_PRICE && missing(save).length > 0;
export interface Find { good: Good; /** Déjà dans l'armoire : poussière gagnée. */ dust: number }
const own = (save: Save, { id, slot }: Good): Save => ({ ...save, owned: [...save.owned, id], worn: { ...save.worn, [slot]: id } });

/** `luck` et `turn` : deux nombres au hasard, de 0 à 1. */
export function openStarChest(save: Save, luck: number, turn: number): { save: Save; find: Find | null } {
  if (!canOpen(save)) return { save, find: null };
  const rarity: Rarity = luck < RARE || save.dry + 1 >= SURE ? "rare" : "common", list = SURPRISES.filter((good) => good.chest === rarity), good = list[Math.min(list.length - 1, Math.floor(turn * list.length))] as Good;
  const paid: Save = { ...save, coins: save.coins - CHEST_PRICE, dry: rarity === "rare" ? 0 : save.dry + 1 }, dust = save.owned.includes(good.id) ? DUST[rarity] : 0;
  return { save: dust ? { ...paid, dust: paid.dust + dust } : own(paid, good), find: { good, dust } };
}
/** Avec assez de poussière, l'objet de son choix. */
export function wish(save: Save, id: string): Save {
  const good = missing(save).find((one) => one.id === id);
  return good && save.dust >= WISH ? own({ ...save, dust: save.dust - WISH }, good) : save;
}
