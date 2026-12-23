/** L'étal de Mélusine : ce qui se vend, et ce que l'on porte. Tout se paie en écus gagnés en jouant. */
import { reserved } from "./forge/recipes";
import type { Save } from "./quest";
import { sell } from "./recolte/bag";
import { fishOf } from "./recolte/catalogue";
import { extraHearts, extraPower, levelOf } from "./tale/ranks";

export type Slot = "hat" | "cloth" | "weapon" | "shield" | "pet" | "mount" | "potion";
export interface Good { id: string; slot: Slot; name: string; note: string; price: number; /** Couleur de l'étoffe, du métal ou du bois. */ dye?: number; /** Force d'une arme, cœurs d'un bouclier. */ power?: number; hearts?: number; /** Modèle de l'arme. */ look?: "sword" | "axe"; /** Offert par l'histoire, jamais vendu. */ gift?: boolean; /** Ne se trouve que dans les coffres étoilés. */ chest?: "common" | "rare" }
export const GOODS: readonly Good[] = [
  { id: "potion", slot: "potion", name: "Potion de cœur", note: "Rend 2 cœurs pendant la chasse", price: 5 },
  { id: "red", slot: "cloth", name: "Tenue rubis", note: "Une cape rouge vif", price: 20, dye: 0xc8323c },
  { id: "green", slot: "cloth", name: "Tenue forêt", note: "Pour passer inaperçu", price: 20, dye: 0x3f8a3a },
  { id: "violet", slot: "cloth", name: "Tenue de nuit", note: "Couleur du ciel étoilé", price: 20, dye: 0x7a3fc0 },
  { id: "shield", slot: "shield", name: "Bouclier de bois", note: "2 cœurs de plus", price: 40, hearts: 2 },
  { id: "hat-crown", slot: "hat", name: "Couronne", note: "En or, avec cinq pierres", price: 45 },
  { id: "axe", slot: "weapon", name: "Hache de bronze", note: "Frappe deux fois plus fort", price: 60, power: 2, look: "axe" },
  { id: "hat-mage", slot: "hat", name: "Chapeau de mage", note: "Avec ses étoiles dorées", price: 70 },
  { id: "hat-helm", slot: "hat", name: "Casque à cornes", note: "Le préféré de Gontran", price: 90 },
  { id: "slime", slot: "pet", name: "Petite gelée", note: "Elle te suit partout", price: 120 },
  { id: "brillelame", slot: "weapon", name: "Brillelame", note: "Forgée par Aldric, elle frappe deux fois plus fort", price: 0, power: 2, look: "sword", gift: true },
  { id: "marin", slot: "cloth", name: "Tenue de marin", note: "Offerte par le port de Port-Mouette", price: 0, dye: 0x2f86d8, gift: true },
  { id: "renardeau", slot: "pet", name: "Roussette", note: "La renarde de Sylvette te suit partout", price: 0, gift: true },
  { id: "lucioles", slot: "cloth", name: "Tenue des lucioles", note: "Dorée comme une lanterne", price: 0, dye: 0xf0a81e, gift: true },
  { id: "passeur", slot: "cloth", name: "Tenue du passeur", note: "Offerte par Barnabé, elle sent la rivière", price: 0, dye: 0x2f9a8a, gift: true },
  { id: "rose", slot: "cloth", name: "Tenue des roses", note: "Cousue par tout le village de Roseline", price: 0, dye: 0xe0608f, gift: true },
  { id: "sables", slot: "cloth", name: "Tenue des sables", note: "Légère comme le vent, offerte par Zahra", price: 0, dye: 0xe89a4a, gift: true },
  { id: "soleil", slot: "cloth", name: "Tenue du soleil", note: "Celle des savants de Soleilune", price: 0, dye: 0xf6d23c, gift: true },
  { id: "laine", slot: "cloth", name: "Manteau de laine", note: "Tricoté par Anselme, chaud comme un câlin", price: 0, dye: 0xf2ece0, gift: true },
  { id: "flocon", slot: "mount", name: "Flocon", note: "Le petit bouquetin te porte au galop dans la campagne", price: 0, gift: true },
  { id: "royale", slot: "cloth", name: "Tenue royale", note: "Le cadeau du roi Aurèle, retrouvé et invité", price: 0, dye: 0x6a3ad0, gift: true },
  { id: "corail", slot: "cloth", name: "Tenue corail", note: "Rose orangé, comme un coquillage", price: 0, dye: 0xff7a5a, gift: true, chest: "common" },
  { id: "menthe", slot: "cloth", name: "Tenue menthe", note: "Fraîche comme un bonbon", price: 0, dye: 0x7fd8b0, gift: true, chest: "common" },
  { id: "ciel", slot: "cloth", name: "Tenue du ciel", note: "Bleue comme un matin d'été", price: 0, dye: 0x8ec8ff, gift: true, chest: "common" },
  { id: "chocolat", slot: "cloth", name: "Tenue chocolat", note: "On a presque envie de la croquer", price: 0, dye: 0x7a4a2c, gift: true, chest: "common" },
  { id: "prune", slot: "cloth", name: "Tenue prune", note: "Pour les héros mystérieux", price: 0, dye: 0xb03ab0, gift: true, chest: "common" },
  { id: "citron", slot: "cloth", name: "Tenue citron", note: "On te voit de très loin", price: 0, dye: 0xf4f06a, gift: true, chest: "common" },
  { id: "or", slot: "cloth", name: "Tenue d'or", note: "Elle brille au soleil", price: 0, dye: 0xffb400, gift: true, chest: "rare" },
  { id: "caramel", slot: "mount", name: "Caramel", note: "Un bouquetin gourmand, au galop tranquille", price: 0, gift: true, chest: "rare" },
  { id: "minuit", slot: "mount", name: "Minuit", note: "Un bouquetin bleu nuit, discret comme une ombre", price: 0, gift: true, chest: "rare" },
  { id: "aurore", slot: "mount", name: "Aurore", note: "Un bouquetin rose, comme le soleil qui se lève", price: 0, gift: true, chest: "rare" },
  { id: "epee-pres", slot: "weapon", name: "Épée des prés", note: "Légère, parfaite pour débuter", price: 0, power: 2, look: "sword", dye: 0x5fe07a, gift: true },
  { id: "bouclier-paille", slot: "shield", name: "Bouclier de paille", note: "Tressé serré, il amortit bien", price: 0, hearts: 2, dye: 0xf0cc58, gift: true },
  { id: "hache-foret", slot: "weapon", name: "Hache de la forêt", note: "Taillée dans une défense polie", price: 0, power: 3, look: "axe", dye: 0x22b060, gift: true },
  { id: "bouclier-ecorce", slot: "shield", name: "Bouclier d'écorce", note: "Solide comme un vieux chêne", price: 0, hearts: 3, dye: 0x8a5a34, gift: true },
  { id: "epee-ecailles", slot: "weapon", name: "Épée d'écailles", note: "Elle ondule comme un serpent", price: 0, power: 4, look: "sword", dye: 0x18a0f0, gift: true },
  { id: "bouclier-nenuphar", slot: "shield", name: "Bouclier nénuphar", note: "Il flotterait presque", price: 0, hearts: 3, dye: 0xe88ac0, gift: true },
  { id: "hache-scorpion", slot: "weapon", name: "Hache du scorpion", note: "Elle pique très fort", price: 0, power: 5, look: "axe", dye: 0xf08a2c, gift: true },
  { id: "bouclier-carapace", slot: "shield", name: "Bouclier carapace", note: "Rien ne passe à travers", price: 0, hearts: 4, dye: 0xf0603a, gift: true },
  { id: "epee-dragon", slot: "weapon", name: "Épée du dragon", note: "Forgée dans une flamme de dragon", price: 0, power: 6, look: "sword", dye: 0xff4a2a, gift: true },
  { id: "bouclier-runes", slot: "shield", name: "Bouclier des runes", note: "Ses runes brillent la nuit", price: 0, hearts: 5, dye: 0x5a8aff, gift: true },
];
export const POTIONS_MAX = 5;
export const goodOf = (id: string | undefined): Good | undefined => GOODS.find((g) => g.id === id);

/** Acheter ; si on l'a déjà, le mettre ou l'enlever. */
export function trade(save: Save, id: string): Save {
  const good = goodOf(id);
  if (!good) return save;
  if (save.owned.includes(id)) return { ...save, worn: { ...save.worn, [good.slot]: save.worn[good.slot] === id ? undefined : id } };
  if (good.gift || save.coins < good.price) return save;
  if (good.slot !== "potion") return { ...save, coins: save.coins - good.price, owned: [...save.owned, id], worn: { ...save.worn, [good.slot]: id } };
  return save.potions >= POTIONS_MAX ? save : { ...save, coins: save.coins - good.price, potions: save.potions + 1 };
}
export const powerOf = (save: Save): number => (goodOf(save.worn.weapon)?.power ?? 1) + extraPower(levelOf(save.xp)) + save.picks.power;
export const heartsOf = (save: Save): number => 4 + (goodOf(save.worn.shield)?.hearts ?? 0) + extraHearts(levelOf(save.xp)) + save.picks.heart;
/** Écus pour un objet du butin des bêtes ; les poissons ont leur propre prix. */
export const LOOT_PRICE = 2;
const fishIn = (bag: Save["bag"]): string[] => Object.keys(bag).filter((id) => fishOf(id));
/** Ce qui reste après la vente : ce qui sert encore à la forge. */
const keptLoots = (save: Save): Save["loots"] => Object.fromEntries(Object.entries(save.loots).map(([id, n]) => [id, Math.min(n, reserved(save, id))] as const).filter(([, n]) => n > 0));
const tally = (loots: Save["loots"]): number => Object.values(loots).reduce((sum, n) => sum + n, 0);
/** Écus que Mélusine donne pour les poissons et le butin dont la forge n'a pas besoin. */
export const worthOf = (save: Save): number => (tally(save.loots) - tally(keptLoots(save))) * LOOT_PRICE + fishIn(save.bag).reduce((sum, id) => sum + sell(save.bag, id, 999).coins, 0);
export const sellAll = (save: Save): Save => ({ ...save, coins: save.coins + worthOf(save), loots: keptLoots(save), bag: fishIn(save.bag).reduce((bag, id) => sell(bag, id, 999).bag, save.bag) });
