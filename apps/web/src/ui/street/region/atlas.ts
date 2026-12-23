/** La carte du royaume : dix villes, cinq biomes, routes et lacs. Des données seulement. */
import type { Spot } from "../ground";

export const BIOMES = ["prairie", "foret", "marais", "desert", "montagne"] as const;
export type Biome = (typeof BIOMES)[number];
export const BIOME_NAMES: Readonly<Record<Biome, string>> = { prairie: "Les Prairies dorées", foret: "La Forêt des murmures", marais: "Le Marais des brumes", desert: "Le Désert de Soleilune", montagne: "Les Monts de Braise" };

export type TownId = "valdore" | "mouette" | "chenevert" | "lanterne" | "pontbrume" | "roseline" | "oasis" | "soleilune" | "caillou" | "givre";
export interface TownSite {
  id: TownId; name: string; biome: Biome; at: Spot;
  /** Chapitre de l'histoire, et niveau conseillé. */
  level: number;
  /** Maisons posées tour à tour autour de la place. */
  houses: readonly string[];
  /** Couleur des toits et des murs. */
  roof?: number; wall?: number;
  /** Objets de la place. */
  props: readonly string[];
  /** Hauteur imposée, pour un port. */
  ground?: number;
}
export const TOWNS: readonly TownSite[] = [
  { id: "valdore", name: "Valdoré", biome: "prairie", at: { x: 0, z: 0 }, level: 1, houses: [], props: [] },
  { id: "mouette", name: "Port-Mouette", biome: "prairie", at: { x: -330, z: 130 }, level: 2, houses: ["house-d", "house-b", "house-a", "house-c"], roof: 0x5f9fd8, props: ["well", "barrels", "stall-fruit", "wagon", "bench"], ground: -1.3 },
  { id: "chenevert", name: "Chênevert", biome: "foret", at: { x: 170, z: 250 }, level: 3, houses: ["house-a", "house-c", "house-d", "house-b"], roof: 0x78a848, props: ["well", "stall-fruit", "hay", "wagon", "bench"] },
  { id: "lanterne", name: "Lanterne-les-Bois", biome: "foret", at: { x: 60, z: 430 }, level: 4, houses: ["treehouse"], props: ["campfire", "stall-potion", "barrels", "bench", "bench"] },
  { id: "pontbrume", name: "Pontbrume", biome: "marais", at: { x: 300, z: 420 }, level: 5, houses: ["stilt"], roof: 0x9a7ab0, props: ["campfire", "barrels", "wagon", "bench", "stall-fruit"] },
  { id: "roseline", name: "Roseline", biome: "marais", at: { x: 440, z: 290 }, level: 6, houses: ["mushhouse"], props: ["well", "stall-potion", "bench", "barrels", "bench"] },
  { id: "oasis", name: "Oasis-des-Palmes", biome: "desert", at: { x: 430, z: 60 }, level: 7, houses: ["tent", "dome", "tent"], props: ["well", "stall-fruit", "barrels", "campfire", "wagon"] },
  { id: "soleilune", name: "Soleilune", biome: "desert", at: { x: 470, z: -180 }, level: 8, houses: ["dome", "ruin", "dome", "column"], props: ["column", "stall-potion", "column", "bench", "barrels"] },
  { id: "caillou", name: "Fort-Caillou", biome: "montagne", at: { x: 230, z: -260 }, level: 9, houses: ["house-a", "tower", "house-b", "house-d"], roof: 0x7f8799, wall: 0xc9cdd6, props: ["forge", "barrels", "campfire", "wagon", "forge"] },
  { id: "givre", name: "Haut-Givre", biome: "montagne", at: { x: 0, z: -390 }, level: 10, houses: ["igloo", "house-a", "igloo"], roof: 0xdcecff, props: ["campfire", "barrels", "bench", "crystal", "stall-potion"] },
];
export const townOf = (id: TownId): TownSite => TOWNS.find((t) => t.id === id) as TownSite;
/** Rayon plat d'une ville ; Valdoré est un rectangle entouré de murs. */
export const TOWN_R = 40;
export const WALLS = { x: 19.4, north: -41.5, south: 26.3 } as const;

/** Points d'ancrage des biomes ; les villes s'y ajoutent. */
export const REALMS: readonly (readonly [Biome, number, number])[] = [
  ["prairie", -160, 60], ["prairie", -210, -90], ["prairie", 60, 90], ["prairie", 130, -30], ["prairie", -90, -140], ["prairie", -260, 220],
  ["foret", -60, 310], ["foret", -190, 350], ["foret", 80, 330], ["foret", -40, 460], ["foret", 210, 180],
  ["marais", 330, 320], ["marais", 390, 390], ["marais", 210, 460], ["marais", 340, 210],
  ["desert", 330, 40], ["desert", 400, -70], ["desert", 530, -40], ["desert", 350, -150], ["desert", 520, 120],
  ["montagne", 110, -340], ["montagne", -160, -330], ["montagne", -300, -240], ["montagne", 330, -340], ["montagne", 110, -220], ["montagne", -60, -270],
  ...TOWNS.map((t) => [t.biome, t.at.x, t.at.z] as const),
];

/** Devant la porte de Valdoré, là où les routes se séparent. */
export const CROSSROADS: Spot = { x: 0, z: 62 };
const by = (...points: number[]): Spot[] => Array.from({ length: points.length / 2 }, (_, i) => ({ x: points[i * 2] ?? 0, z: points[i * 2 + 1] ?? 0 }));
/** Routes, d'une ville à l'autre. */
export const ROADS: readonly (readonly Spot[])[] = [
  by(0, 27, 0, 62), by(0, 62, -70, 84, -170, 70, -250, 116, -330, 130), by(0, 62, 60, 92, 84, 170, 140, 210, 170, 250),
  by(170, 250, 150, 320, 92, 370, 60, 430), by(60, 430, 130, 450, 210, 400, 300, 420), by(300, 420, 360, 380, 384, 320, 440, 290),
  by(440, 290, 470, 220, 420, 140, 430, 60), by(430, 60, 420, -20, 480, -100, 470, -180), by(470, -180, 400, -210, 320, -230, 230, -260),
  by(230, -260, 160, -300, 80, -350, 0, -390), by(0, -390, -70, -300, -110, -180, -90, -60, -60, 30, 0, 62), by(170, 250, 250, 270, 330, 230, 440, 290),
];
export interface Lake { x: number; z: number; r: number; /** Hauteur de l'eau. */ level: number }
export const LAKES: readonly Lake[] = [
  { x: -118, z: 138, r: 27, level: 0.4 }, { x: 112, z: 246, r: 15, level: 3 }, { x: -50, z: 380, r: 24, level: 3 },
  { x: 470, z: 34, r: 15, level: 2.2 }, { x: 112, z: -258, r: 22, level: 15 }, { x: 60, z: -50, r: 13, level: 0.6 },
];
/** Baies creusées dans la côte. */
export const BAYS: readonly { x: number; z: number; r: number }[] = [{ x: -430, z: 130, r: 78 }, { x: 330, z: 520, r: 60 }];
/** Terres ajoutées dans l'eau : l'îlot de la grande grenouille, et la butte où s'appuie le pont. */
export const ISLETS: readonly Lake[] = [{ x: 300, z: 508, r: 19, level: -1.5 }, { x: 300, z: 466, r: 7, level: -1.5 }];
/** Terrasse du roi oublié, taillée au sommet de la montagne : plate en haut, assez douce autour pour y monter. */
export const TERRACE = { x: -32, z: -258, r: 17, level: 42, slope: 0.62 } as const;
/** Milieu et rayon de l'île. */
export const ISLE = { x: 60, z: 30, r: 545 } as const;
export const SEA = -2.5;
