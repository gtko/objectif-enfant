/** Couleurs du décor selon l'heure de l'appareil : aube, jour, crépuscule, nuit. */
export type Moment = "dawn" | "day" | "dusk" | "night";
export interface Palette {
  moment: Moment;
  zenith: number; sky: number; horizon: number;
  sun: number; sunPower: number; sunAt: readonly [number, number, number];
  ambient: number; ground: number; ambientPower: number;
  water: number; cloud: number;
  /** Force des étoiles et des lumières (fenêtres, lanternes, lucioles), de 0 à 1. */
  stars: number; lights: number;
}

const PALETTES: Readonly<Record<Moment, Palette>> = {
  dawn: {
    moment: "dawn", zenith: 0x3b5b8c, sky: 0x9aa9bf, horizon: 0xf6c49a, sun: 0xffd3a1, sunPower: 3, sunAt: [36, 17, 12],
    ambient: 0xb9c6e0, ground: 0x5d5a46, ambientPower: 2, water: 0x6d93a8, cloud: 0xffe2cb, stars: 0.12, lights: 0.65,
  },
  day: {
    moment: "day", zenith: 0x2b6cb0, sky: 0x74aeda, horizon: 0xd3e6e2, sun: 0xfff0cf, sunPower: 3.1, sunAt: [-26, 34, 18],
    ambient: 0xcfe3f5, ground: 0x5b6b3c, ambientPower: 1.7, water: 0x3f8fae, cloud: 0xffffff, stars: 0, lights: 0.3,
  },
  dusk: {
    moment: "dusk", zenith: 0x1f2a55, sky: 0x7a4d74, horizon: 0xf08a4b, sun: 0xff9d57, sunPower: 2.9, sunAt: [-38, 14, 4],
    ambient: 0x9a93c4, ground: 0x4a3a3a, ambientPower: 1.45, water: 0x6a5f86, cloud: 0xe99a78, stars: 0.35, lights: 0.9,
  },
  night: {
    moment: "night", zenith: 0x070d24, sky: 0x16264e, horizon: 0x3a5a7d, sun: 0xa9c4ff, sunPower: 1.7, sunAt: [24, 30, 10],
    ambient: 0x6b8ac8, ground: 0x22323f, ambientPower: 1.9, water: 0x23456b, cloud: 0x3d5480, stars: 1, lights: 1,
  },
};

export function momentAt(hour: number): Moment {
  if (hour >= 6 && hour < 9) return "dawn";
  if (hour >= 9 && hour < 17) return "day";
  if (hour >= 17 && hour < 20) return "dusk";
  return "night";
}

export const paletteAt = (hour: number): Palette => PALETTES[momentAt(hour)];
