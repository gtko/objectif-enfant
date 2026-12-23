/** Le bestiaire : vingt monstres, dix animaux et dix chefs. Des fiches seulement, sans règle ni affichage. */
export const BIOMES = ["prairie", "foret", "montagne", "marais", "desert"] as const;
export type Biome = (typeof BIOMES)[number];
/**
 * Façon de se battre. hop : bondit. charge : gratte le sol puis fonce. swoop : vole et plonge.
 * swipe : approche et donne un coup de patte. spit : lance une boule de loin. flee : un animal, qui se sauve.
 */
export type Style = "hop" | "charge" | "swoop" | "swipe" | "spit" | "flee";
/** Façon de bouger, pour l'affichage. */
export type Gait = "blob" | "quad" | "bound" | "biped" | "pole" | "bird" | "wings" | "float" | "legs" | "slither";

export const LOOTS = {
  gelee: "Goutte de gelée", lampe: "Petite lampe", aile: "Aile transparente", miel: "Pot de miel", paille: "Brin de paille", bouton: "Bouton bleu",
  mousse: "Touffe de mousse", defense: "Défense polie", chapeau: "Chapeau rouge", spore: "Spore qui brille", soie: "Fil de soie", ecorce: "Écorce dure", pousse: "Jeune pousse",
  bulle: "Bulle du marais", etincelle: "Étincelle bleue", ecaille: "Écaille verte", dent: "Grosse dent", carapace: "Carapace de sable", pince: "Belle pince", dard: "Dard brillant",
  epine: "Épine fine", fleur: "Fleur du désert", bandelette: "Bandelette", bijou: "Bijou ancien", fourrure: "Fourrure bleue", croc: "Croc blanc", caillou: "Caillou lisse", rune: "Rune qui brille", flamme: "Flamme de dragon",
  viande: "Gibier", cuir: "Cuir souple", plume: "Plume", corne: "Corne", laine: "Poils doux", oeuf: "Gros œuf",
} as const;
export type LootId = keyof typeof LOOTS;
/** Ce que l'on trouve, et la chance de le trouver, de 0 à 1. */
export type Drop = readonly [loot: LootId, chance: number];

export interface Species {
  name: string; animal: boolean; biomes: readonly Biome[];
  /** De 1 à 10. */
  level: number;
  hp: number; style: Style; gait: Gait;
  /** Vitesse de marche, en mètres par seconde ; le héros court à 4,4. */
  pace: number;
  /** Rayon du corps, en mètres. */
  size: number;
  /** Écus gagnés. */
  coins: number;
  drops: readonly Drop[];
}
type Stats = Pick<Species, "level" | "hp" | "pace" | "size" | "coins" | "drops">;
type Way = Pick<Species, "style" | "gait">;
const monster = (name: string, biomes: readonly Biome[], way: Way, stats: Stats): Species => ({ name, animal: false, biomes, ...way, ...stats });
const animal = (name: string, biomes: readonly Biome[], gait: Gait, stats: Stats): Species => ({ name, animal: true, biomes, style: "flee", gait, ...stats });

/** L'identifiant est aussi le nom du modèle dans bestiaire.glb. */
export const SPECIES = {
  slime: monster("Gelée", ["prairie", "foret"], { style: "hop", gait: "blob" }, { level: 1, hp: 3, pace: 0, size: 0.55, coins: 3, drops: [["gelee", 0.8]] }),
  taupe: monster("Taupe casquée", ["prairie"], { style: "swipe", gait: "biped" }, { level: 1, hp: 4, pace: 1.7, size: 0.4, coins: 4, drops: [["caillou", 0.7], ["lampe", 0.2]] }),
  guepe: monster("Grosse guêpe", ["prairie"], { style: "swoop", gait: "wings" }, { level: 2, hp: 5, pace: 2.6, size: 0.45, coins: 5, drops: [["aile", 0.7], ["miel", 0.3]] }),
  epouvantail: monster("Épouvantail farceur", ["prairie"], { style: "swipe", gait: "pole" }, { level: 2, hp: 6, pace: 1.8, size: 0.4, coins: 6, drops: [["paille", 0.9], ["bouton", 0.25]] }),
  boar: monster("Sanglier de mousse", ["foret", "prairie"], { style: "charge", gait: "quad" }, { level: 3, hp: 10, pace: 1.4, size: 0.7, coins: 10, drops: [["mousse", 0.8], ["defense", 0.3], ["viande", 0.5]] }),
  champignon: monster("Champignon grognon", ["foret", "marais"], { style: "spit", gait: "biped" }, { level: 3, hp: 8, pace: 1.3, size: 0.4, coins: 8, drops: [["spore", 0.7], ["chapeau", 0.3]] }),
  araignee: monster("Araignée tisseuse", ["foret"], { style: "spit", gait: "legs" }, { level: 4, hp: 11, pace: 2.1, size: 0.6, coins: 11, drops: [["soie", 0.8]] }),
  souche: monster("Vieille souche", ["foret"], { style: "swipe", gait: "biped" }, { level: 4, hp: 14, pace: 1.1, size: 0.5, coins: 12, drops: [["ecorce", 0.8], ["pousse", 0.25]] }),
  crapaud: monster("Crapaud gonflé", ["marais"], { style: "hop", gait: "bound" }, { level: 5, hp: 15, pace: 0, size: 0.6, coins: 14, drops: [["bulle", 0.8]] }),
  feufollet: monster("Feu follet", ["marais", "foret"], { style: "spit", gait: "float" }, { level: 5, hp: 12, pace: 2.2, size: 0.4, coins: 14, drops: [["etincelle", 0.7]] }),
  serpent: monster("Serpent des roseaux", ["marais", "desert"], { style: "spit", gait: "slither" }, { level: 6, hp: 17, pace: 1.7, size: 0.5, coins: 16, drops: [["ecaille", 0.8]] }),
  croco: monster("Croco boueux", ["marais"], { style: "charge", gait: "quad" }, { level: 6, hp: 22, pace: 1.3, size: 0.7, coins: 18, drops: [["ecaille", 0.6], ["dent", 0.4]] }),
  crabe: monster("Crabe des sables", ["desert"], { style: "swipe", gait: "legs" }, { level: 7, hp: 24, pace: 2, size: 0.6, coins: 20, drops: [["carapace", 0.6], ["pince", 0.4]] }),
  scorpion: monster("Scorpion", ["desert"], { style: "charge", gait: "legs" }, { level: 7, hp: 22, pace: 1.9, size: 0.6, coins: 20, drops: [["carapace", 0.6], ["dard", 0.4]] }),
  cactus: monster("Cactus piquant", ["desert"], { style: "spit", gait: "biped" }, { level: 8, hp: 26, pace: 1.1, size: 0.45, coins: 23, drops: [["epine", 0.9], ["fleur", 0.3]] }),
  momie: monster("Momie étourdie", ["desert"], { style: "swipe", gait: "biped" }, { level: 8, hp: 28, pace: 1.5, size: 0.4, coins: 24, drops: [["bandelette", 0.9], ["bijou", 0.2]] }),
  loup: monster("Loup des neiges", ["montagne", "foret"], { style: "charge", gait: "quad" }, { level: 9, hp: 30, pace: 2.6, size: 0.6, coins: 27, drops: [["fourrure", 0.7], ["croc", 0.4]] }),
  chauvesouris: monster("Chauve-souris des grottes", ["montagne", "marais"], { style: "swoop", gait: "wings" }, { level: 9, hp: 24, pace: 3, size: 0.45, coins: 26, drops: [["aile", 0.6], ["croc", 0.3]] }),
  golem: monster("Golem de pierre", ["montagne"], { style: "swipe", gait: "biped" }, { level: 10, hp: 42, pace: 1.1, size: 0.7, coins: 32, drops: [["caillou", 0.9], ["rune", 0.3]] }),
  dragonnet: monster("Dragonnet", ["montagne"], { style: "spit", gait: "biped" }, { level: 10, hp: 38, pace: 1.7, size: 0.6, coins: 34, drops: [["flamme", 0.6], ["dent", 0.3]] }),
  lapin: animal("Lapin", ["prairie", "foret"], "bound", { level: 1, hp: 1, pace: 1, size: 0.25, coins: 1, drops: [["viande", 1], ["laine", 0.5]] }),
  faisan: animal("Faisan", ["prairie"], "bird", { level: 1, hp: 1, pace: 0.8, size: 0.25, coins: 2, drops: [["plume", 1], ["viande", 0.6]] }),
  renard: animal("Renard", ["foret"], "quad", { level: 3, hp: 3, pace: 1.1, size: 0.3, coins: 4, drops: [["laine", 1], ["cuir", 0.3]] }),
  cerf: animal("Cerf", ["foret"], "quad", { level: 4, hp: 6, pace: 1, size: 0.45, coins: 7, drops: [["viande", 1], ["cuir", 0.8], ["corne", 0.3]] }),
  canard: animal("Canard", ["marais"], "bird", { level: 5, hp: 3, pace: 0.7, size: 0.25, coins: 4, drops: [["plume", 1], ["viande", 0.6]] }),
  heron: animal("Héron", ["marais"], "bird", { level: 6, hp: 4, pace: 0.8, size: 0.3, coins: 6, drops: [["plume", 1]] }),
  gazelle: animal("Gazelle", ["desert"], "quad", { level: 7, hp: 7, pace: 1.2, size: 0.4, coins: 9, drops: [["viande", 1], ["cuir", 0.8], ["corne", 0.3]] }),
  autruche: animal("Autruche", ["desert"], "bird", { level: 8, hp: 9, pace: 1.1, size: 0.45, coins: 11, drops: [["plume", 1], ["oeuf", 0.4]] }),
  marmotte: animal("Marmotte", ["montagne"], "bound", { level: 9, hp: 6, pace: 0.9, size: 0.3, coins: 8, drops: [["laine", 1], ["viande", 0.6]] }),
  bouquetin: animal("Bouquetin", ["montagne"], "quad", { level: 10, hp: 12, pace: 1, size: 0.45, coins: 13, drops: [["corne", 0.7], ["viande", 1], ["cuir", 0.8]] }),
} as const satisfies Readonly<Record<string, Species>>;
export type SpeciesId = keyof typeof SPECIES;
export const IDS = Object.keys(SPECIES) as SpeciesId[];
export const speciesOf = (id: SpeciesId): Species => SPECIES[id];

/** Un chef par ville, dans l'ordre des dix chapitres de l'histoire. */
export interface Boss {
  id: string; name: string; biome: Biome; level: number;
  /** Règles et butin de cette espèce. */
  kind: SpeciesId;
  /** Modèle propre à ce chef ; sinon celui de l'espèce. */
  model?: "geant" | "roi";
  /** Pas du modèle, s'il ne bouge pas comme l'espèce. */
  gait?: Gait;
  scale: number; hp: number; coins: number;
  /** Teinte du corps : force du rouge, du vert et du bleu ; au-dessus de 1, la couleur s'éclaircit. */
  tint?: readonly [number, number, number];
  /** Couronne posée sur la tête : hauteur, avancée et taille dans le repère du modèle. */
  crown?: readonly [y: number, z: number, size: number];
}
export const BOSSES: readonly Boss[] = [
  { id: "grand-sanglier", name: "Le grand sanglier de mousse", biome: "prairie", level: 1, kind: "boar", scale: 1.7, hp: 14, coins: 40 },
  { id: "roi-gelees", name: "Le roi des gelées", biome: "prairie", level: 2, kind: "slime", scale: 2.6, hp: 20, coins: 50, crown: [0.74, 0, 2.1] },
  { id: "vieux-chene", name: "Le vieux chêne grognon", biome: "foret", level: 3, kind: "souche", scale: 2.3, hp: 30, coins: 60 },
  { id: "reine-araignee", name: "La reine araignée", biome: "foret", level: 4, kind: "araignee", scale: 2.2, hp: 40, coins: 70, crown: [0.6, 0.3, 1.2] },
  { id: "grande-grenouille", name: "La grande grenouille", biome: "marais", level: 5, kind: "crapaud", scale: 2.3, hp: 52, coins: 80 },
  { id: "serpent-brumes", name: "Le serpent des brumes", biome: "marais", level: 6, kind: "serpent", scale: 2.1, hp: 64, coins: 90, tint: [1.6, 1.15, 4.2] },
  { id: "scorpion-dore", name: "Le scorpion doré", biome: "desert", level: 7, kind: "scorpion", scale: 2.2, hp: 78, coins: 100, tint: [1.25, 2.3, 0.9] },
  { id: "gardien-pierre", name: "Le gardien de pierre", biome: "desert", level: 8, kind: "golem", scale: 1.8, hp: 92, coins: 110, tint: [1.7, 1.35, 0.85] },
  { id: "geant-glace", name: "Le géant de glace", biome: "montagne", level: 9, kind: "golem", model: "geant", scale: 1.6, hp: 108, coins: 120 },
  { id: "roi-oublie", name: "Le roi oublié", biome: "montagne", level: 10, kind: "feufollet", model: "roi", gait: "float", scale: 1.5, hp: 125, coins: 150 },
];
/** Des amis qu'on ne combat jamais : le vieux dragon, le roi qui a retrouvé ses couleurs et le bouquetin que l'on monte. */
export const FRIENDS: readonly Boss[] = [
  { id: "braise", name: "Braise", biome: "montagne", level: 10, kind: "dragonnet", scale: 4, hp: 1, coins: 0, tint: [1.5, 0.75, 0.6] },
  { id: "aurele", name: "Le roi Aurèle", biome: "montagne", level: 10, kind: "feufollet", model: "roi", gait: "float", scale: 1.3, hp: 1, coins: 0, tint: [1.7, 1.3, 1.45] },
  { id: "flocon", name: "Flocon", biome: "montagne", level: 9, kind: "bouquetin", scale: 1.25, hp: 1, coins: 0, tint: [2.3, 2.6, 3.2] },
  { id: "caramel", name: "Caramel", biome: "montagne", level: 9, kind: "bouquetin", scale: 1.25, hp: 1, coins: 0, tint: [1.5, 0.95, 0.5] },
  { id: "minuit", name: "Minuit", biome: "montagne", level: 9, kind: "bouquetin", scale: 1.25, hp: 1, coins: 0, tint: [0.35, 0.5, 1.6] },
  { id: "aurore", name: "Aurore", biome: "montagne", level: 9, kind: "bouquetin", scale: 1.25, hp: 1, coins: 0, tint: [2.7, 1.5, 2.6] },
];
export const bossOf = (id: string | undefined): Boss | undefined => [...BOSSES, ...FRIENDS].find((b) => b.id === id);

/** Les espèces d'un biome, de la plus facile à la plus forte. */
export const living = (biome: Biome, animals: boolean): SpeciesId[] => IDS.filter((id) => speciesOf(id).biomes.includes(biome) && speciesOf(id).animal === animals).sort((a, b) => speciesOf(a).level - speciesOf(b).level);
