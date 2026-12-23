/** L'apparence choisie par l'enfant. Des données et leur relecture, sans aucun rendu. */
export const BODIES = ["girl", "boy"] as const, HAIRS = ["longue", "chignons", "courte", "rase", "boule", "capuche"] as const, OUTFITS = ["ranger", "peasant"] as const;
export type Body = (typeof BODIES)[number];
export type Hair = (typeof HAIRS)[number];
export type Outfit = (typeof OUTFITS)[number];
/** Rangs dans les palettes ci-dessous. */
export interface Look { body: Body; hair: Hair; outfit: Outfit; skin: number; tone: number; eyes: number; cloth: number }
export interface Swatch { name: string; color: number }
export const SKINS: readonly Swatch[] = [{ name: "Peau très claire", color: 0xf4c9a8 }, { name: "Peau claire", color: 0xe6ac7e }, { name: "Peau dorée", color: 0xc98a58 }, { name: "Peau brune", color: 0x96603c }, { name: "Peau foncée", color: 0x633d28 }, { name: "Peau très foncée", color: 0x41281c }];
export const TONES: readonly Swatch[] = [{ name: "Cheveux noirs", color: 0x1c1614 }, { name: "Cheveux bruns", color: 0x4a2c1a }, { name: "Cheveux châtains", color: 0x8a5228 }, { name: "Cheveux roux", color: 0xc8521c }, { name: "Cheveux blonds", color: 0xe8b850 }, { name: "Cheveux roses", color: 0xe85a9c }, { name: "Cheveux bleus", color: 0x3a7ae0 }];
export const EYES: readonly Swatch[] = [{ name: "Yeux marron", color: 0x6a3a18 }, { name: "Yeux noisette", color: 0xa8742c }, { name: "Yeux verts", color: 0x3f9a4a }, { name: "Yeux bleus", color: 0x3a86d8 }, { name: "Yeux gris", color: 0x7f92a0 }, { name: "Yeux violets", color: 0x8a4ad0 }];
export const CLOTHS: readonly Swatch[] = [{ name: "Tenue bleue", color: 0x4a5ea8 }, { name: "Tenue turquoise", color: 0x2a9a9a }, { name: "Tenue orange", color: 0xe07a2a }, { name: "Tenue framboise", color: 0xc83a6a }, { name: "Tenue lilas", color: 0x9a78d8 }, { name: "Tenue crème", color: 0xe8d8b8 }];
export const HAIR_NAMES: Readonly<Record<Hair, string>> = { longue: "Longs", chignons: "Chignons", courte: "Mèche", rase: "Courts", boule: "Très courts", capuche: "Capuche" };
export const OUTFIT_NAMES: Readonly<Record<Outfit, string>> = { ranger: "Aventure", peasant: "Village" };

/** Le héros à capuche des premières versions. */
export const FIRST_LOOK: Look = { body: "boy", hair: "capuche", outfit: "ranger", skin: 1, tone: 1, eyes: 0, cloth: 0 };
const PALETTES = { skin: SKINS, tone: TONES, eyes: EYES, cloth: CLOTHS } as const;
export type Shade = keyof typeof PALETTES;
export const colorOf = (look: Look, part: Shade): number => (PALETTES[part][look[part]] ?? (PALETTES[part][0] as Swatch)).color;

/** Apparence relue depuis l'appareil ; `null` si elle manque ou si elle est abîmée. */
export function lookIn(raw: unknown): Look | null {
  if (typeof raw !== "object" || raw === null) return null;
  const look = { ...FIRST_LOOK, ...raw };
  const known = BODIES.includes(look.body) && HAIRS.includes(look.hair) && OUTFITS.includes(look.outfit);
  return known && (Object.keys(PALETTES) as Shade[]).every((part) => PALETTES[part][look[part]] !== undefined) ? look : null;
}
const pick = <T,>(list: readonly T[], luck: () => number): T => list[Math.floor(luck() * list.length)] as T;
/** Un héros au hasard, pour l'enfant qui hésite. */
export function anyLook(luck: () => number = Math.random): Look {
  const rank = (part: Shade): number => Math.floor(luck() * PALETTES[part].length);
  return { body: pick(BODIES, luck), hair: pick(HAIRS, luck), outfit: pick(OUTFITS, luck), skin: rank("skin"), tone: rank("tone"), eyes: rank("eyes"), cloth: rank("cloth") };
}
