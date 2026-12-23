/** Fabriquer à la forge : ce qu'il manque, et l'échange des matériaux contre l'objet. Règles pures. */
import { type LootId, LOOTS } from "../bestiaire/species";
import type { Save } from "../quest";
import { countOf, giveAll } from "../recolte/bag";
import { thingOf } from "../recolte/catalogue";
import { goodOf } from "../shop";
import { type Recipe, RECIPES, toMake } from "./recipes";

export interface Need { id: string; name: string; have: number; want: number }
export const needsOf = ({ loots, bag }: Save, recipe: Recipe): Need[] => [
  ...Object.entries(recipe.loots).map(([id, want]) => ({ id, name: LOOTS[id as LootId], have: loots[id] ?? 0, want })),
  ...Object.entries(recipe.things).map(([id, want]) => ({ id, name: thingOf(id)?.name ?? id, have: countOf(bag, id), want })),
];
export const hasNeeds = (save: Save, recipe: Recipe): boolean => needsOf(save, recipe).every(({ have, want }) => have >= want);
export const canMake = (save: Save, recipe: Recipe): boolean => !save.owned.includes(recipe.id) && save.coins >= recipe.coins && hasNeeds(save, recipe);
/** Le premier objet que l'on peut fabriquer maintenant et que l'on ne pouvait pas fabriquer avant. */
export const newlyReady = (before: Save, now: Save): Recipe | undefined => toMake(now).find((recipe) => canMake(now, recipe) && !canMake(before, recipe));

/** Échange les matériaux et les écus contre l'objet, aussitôt porté ; sans tout ce qu'il faut, rien ne change. */
export function craft(save: Save, id: string): Save {
  const recipe = RECIPES.find((one) => one.id === id), good = goodOf(id);
  if (!recipe || !good || !canMake(save, recipe)) return save;
  const loots = Object.fromEntries(Object.entries(save.loots).map(([loot, n]) => [loot, n - (recipe.loots[loot as LootId] ?? 0)] as const).filter(([, n]) => n > 0));
  return { ...save, coins: save.coins - recipe.coins, loots, bag: giveAll(save.bag, recipe.things) ?? save.bag, owned: [...save.owned, id], worn: { ...save.worn, [good.slot]: id } };
}
