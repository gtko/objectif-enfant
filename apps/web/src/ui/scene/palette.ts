/** Couleurs du décor selon l'heure de l'appareil : aube, jour, crépuscule, nuit. */
export type Moment = "dawn" | "day" | "dusk" | "night";
export interface Palette {
  moment: Moment;
  zenith: number; sky: number; horizon: number;
  sun: number; sunPower: number; sunAt: readonly [number, number, number];
  ambient: number; ground: number; ambientPower: number;
  water: number; shallow: number; foam: number; cloud: number;
  /** Contre-jour posé sur le bord des formes. */
  rim: number;
  /** Force des étoiles et des lumières (fenêtres, lanternes, lucioles), de 0 à 1. */
  stars: number; lights: number;
}

const PALETTES: Readonly<Record<Moment, Palette>> = {
  dawn: {
    moment: "dawn", zenith: 0x4a7fe0, sky: 0x9cc4f5, horizon: 0xffd2a6, sun: 0xffc98a, sunPower: 3.4, sunAt: [36, 19, 14],
    ambient: 0xc9d4ff, ground: 0x7f8a5a, ambientPower: 1.9, water: 0x2f86c4, shallow: 0x6fd6d8, foam: 0xfff3e2, cloud: 0xffe9dc, rim: 0xffc9a0, stars: 0.1, lights: 0.6,
  },
  day: {
    moment: "day", zenith: 0x1f6fe5, sky: 0x55b4ff, horizon: 0xcdf0ff, sun: 0xfff0c4, sunPower: 3.5, sunAt: [-26, 34, 20],
    ambient: 0xbfe2ff, ground: 0x8fb35a, ambientPower: 1.7, water: 0x1286d6, shallow: 0x4fe0e0, foam: 0xffffff, cloud: 0xffffff, rim: 0xa8dcff, stars: 0, lights: 0.3,
  },
  dusk: {
    moment: "dusk", zenith: 0x3b2a86, sky: 0xb2559f, horizon: 0xffa35c, sun: 0xffa050, sunPower: 3.3, sunAt: [-38, 17, 8],
    ambient: 0xb9a0ee, ground: 0x6d5566, ambientPower: 1.7, water: 0x4c55b8, shallow: 0xd982b0, foam: 0xffe3cc, cloud: 0xffb99a, rim: 0xff9fc0, stars: 0.35, lights: 0.9,
  },
  night: {
    moment: "night", zenith: 0x0b1550, sky: 0x24409a, horizon: 0x4f86cf, sun: 0xa9c8ff, sunPower: 2.1, sunAt: [24, 30, 14],
    ambient: 0x7fa0f0, ground: 0x2f4a6a, ambientPower: 1.8, water: 0x1b4aa0, shallow: 0x3f9fd0, foam: 0xbfe6ff, cloud: 0x6c86c9, rim: 0x86b8ff, stars: 1, lights: 1,
  },
};

export function momentAt(hour: number): Moment {
  if (hour >= 6 && hour < 9) return "dawn";
  if (hour >= 9 && hour < 17) return "day";
  if (hour >= 17 && hour < 20) return "dusk";
  return "night";
}

export const paletteAt = (hour: number): Palette => PALETTES[momentAt(hour)];
