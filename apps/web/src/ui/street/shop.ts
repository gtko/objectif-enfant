/** L'étal de Mélusine : ce qui se vend, et ce que l'on porte. Tout se paie en écus gagnés en jouant. */
import type { Save } from "./quest";

export type Slot = "hat" | "cloth" | "weapon" | "shield" | "pet" | "potion";
export interface Good { id: string; slot: Slot; name: string; note: string; price: number; /** Couleur de l'étoffe. */ dye?: number }
export const GOODS: readonly Good[] = [
  { id: "potion", slot: "potion", name: "Potion de cœur", note: "Rend 2 cœurs pendant la chasse", price: 5 },
  { id: "red", slot: "cloth", name: "Tenue rubis", note: "Une cape rouge vif", price: 20, dye: 0xc8323c },
  { id: "green", slot: "cloth", name: "Tenue forêt", note: "Pour passer inaperçu", price: 20, dye: 0x3f8a3a },
  { id: "violet", slot: "cloth", name: "Tenue de nuit", note: "Couleur du ciel étoilé", price: 20, dye: 0x7a3fc0 },
  { id: "shield", slot: "shield", name: "Bouclier de bois", note: "2 cœurs de plus", price: 40 },
  { id: "hat-crown", slot: "hat", name: "Couronne", note: "En or, avec cinq pierres", price: 45 },
  { id: "axe", slot: "weapon", name: "Hache de bronze", note: "Frappe deux fois plus fort", price: 60 },
  { id: "hat-mage", slot: "hat", name: "Chapeau de mage", note: "Avec ses étoiles dorées", price: 70 },
  { id: "hat-helm", slot: "hat", name: "Casque à cornes", note: "Le préféré de Gontran", price: 90 },
  { id: "slime", slot: "pet", name: "Petite gelée", note: "Elle te suit partout", price: 120 },
];
export const POTIONS_MAX = 5;
export const goodOf = (id: string | undefined): Good | undefined => GOODS.find((g) => g.id === id);

/** Acheter ; si on l'a déjà, le mettre ou l'enlever. */
export function trade(save: Save, id: string): Save {
  const good = goodOf(id);
  if (!good) return save;
  if (save.owned.includes(id)) return { ...save, worn: { ...save.worn, [good.slot]: save.worn[good.slot] === id ? undefined : id } };
  if (save.coins < good.price) return save;
  if (good.slot !== "potion") return { ...save, coins: save.coins - good.price, owned: [...save.owned, id], worn: { ...save.worn, [good.slot]: id } };
  return save.potions >= POTIONS_MAX ? save : { ...save, coins: save.coins - good.price, potions: save.potions + 1 };
}
export const powerOf = (save: Save): number => (save.worn.weapon === "axe" ? 2 : 1);
export const heartsOf = (save: Save): number => (save.worn.shield ? 6 : 4);
