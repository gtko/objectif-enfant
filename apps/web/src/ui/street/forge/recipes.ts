/** Les plans de la forge d'Aldric : une arme et un bouclier par région, avec ce que l'on y trouve. Règles pures. */
import type { LootId } from "../bestiaire/species";
import type { Save } from "../quest";
import type { Biome } from "../recolte/catalogue";

export interface Recipe { id: string; biome: Biome; coins: number; /** Butin des bêtes. */ loots: Readonly<Partial<Record<LootId, number>>>; /** Récoltes. */ things: Readonly<Record<string, number>> }
export const RECIPES: readonly Recipe[] = [
  { id: "epee-pres", biome: "prairie", coins: 10, loots: { gelee: 3, aile: 2 }, things: { lin: 3 } },
  { id: "bouclier-paille", biome: "prairie", coins: 10, loots: { paille: 3, caillou: 2 }, things: { ble: 5 } },
  { id: "hache-foret", biome: "foret", coins: 25, loots: { defense: 1, soie: 3 }, things: { bois: 6 } },
  { id: "bouclier-ecorce", biome: "foret", coins: 25, loots: { ecorce: 3, mousse: 3 }, things: { resine: 2 } },
  { id: "epee-ecailles", biome: "marais", coins: 45, loots: { ecaille: 4, dent: 2 }, things: { roseau: 5 } },
  { id: "bouclier-nenuphar", biome: "marais", coins: 45, loots: { bulle: 3, etincelle: 2 }, things: { nenuphar: 4 } },
  { id: "hache-scorpion", biome: "desert", coins: 70, loots: { dard: 2, pince: 2 }, things: { sel: 3 } },
  { id: "bouclier-carapace", biome: "desert", coins: 70, loots: { carapace: 4, epine: 3 }, things: { cactus: 2 } },
  { id: "epee-dragon", biome: "montagne", coins: 100, loots: { flamme: 3, croc: 2 }, things: { fer: 4, cristal: 1 } },
  { id: "bouclier-runes", biome: "montagne", coins: 100, loots: { rune: 2, fourrure: 3 }, things: { pierre: 6, or: 2 } },
];
export const toMake = ({ owned }: Pick<Save, "owned">): Recipe[] => RECIPES.filter(({ id }) => !owned.includes(id));
/** Butin que Mélusine n'achète pas : il servira à la forge. */
export const reserved = (save: Pick<Save, "owned">, loot: string): number => toMake(save).reduce((sum, { loots }) => sum + (loots[loot as LootId] ?? 0), 0);
