/** Les quatre costumes : coiffure, casque, cape, ailes. Chaque apparence ajoute des pièces. */
import type { Object3D } from "three";
import type { HeroKind } from "@objectif-enfant/core";
import { gold, magic, shield, staff, steel, sword, wand, type Outfit } from "./body";
import { ball, clay, drape, gem, limbs, lock, paint, ring, tone, turned, type Skin, type Vec } from "./kit";
import { dig, egg, limb, slab } from "./sculpt";

export interface Costume { head: Object3D[]; right: Object3D[]; left: Object3D[]; drift: Object3D[]; extra: Object3D[] }

/** Calotte de cheveux, qui laisse le visage libre. */
const scalp = (o: Outfit): Object3D => clay(o.hair, [egg([0, 0.075, -0.045], [0.272, 0.262, 0.262]), dig(egg([0, -0.09, 0.22], [0.225, 0.235, 0.24]))], { k: 0.025, cell: 0.0125 });

type Strand = readonly [Vec, Vec, Vec, number];
/** Mèches : départ, milieu, pointe, largeur. Avec `both`, chaque mèche est doublée en miroir. */
function strands(color: Skin, list: readonly Strand[], both = false): Object3D[] {
  const flip = ([x, y, z]: Vec): Vec => [-x, y, z];
  return list.flatMap(([a, b, c, r]) => [lock([a, b, c], r, color, 0.55), ...(both ? [lock([flip(a), flip(b), flip(c)], r, color, 0.55)] : [])]);
}

/** Cape : elle s'évase vers le bas et ondule. */
function cape(o: Outfit, color: string): Object3D[] {
  const long = 0.62 + o.stage * 0.07;
  const cloth = (u: number, v: number): Vec => {
    const x = (u - 0.5) * (0.46 + v * 0.5);
    return [x, 0.02 - v * long - Math.cos((u - 0.5) * Math.PI) * 0.03 * (1 - v), -0.02 - Math.sin(v * 1.6) * 0.2 + Math.cos(u * Math.PI * 5) * 0.035 * v + Math.abs(u - 0.5) * 0.16 * (1 - v)];
  };
  const hem: Vec[] = Array.from({ length: 12 }, (_, i) => cloth(i / 11, 1));
  return [drape(cloth, color), limbs(gold(o), hem, 0.013)];
}

function scarf(o: Outfit): Object3D[] {
  const tail = (x: number, long: number, sway: number) => drape((u, v) => [x + (u - 0.5) * (0.1 + v * 0.08) + Math.sin(v * 3 + sway) * 0.09 * v, 0.06 - v * long * 0.75, -0.06 - v * long * 0.6 + Math.sin(v * 7 + sway) * 0.045 + Math.sin(u * 3) * 0.02], o.trim);
  return [tail(-0.07, 0.85, 0), tail(0.07, 0.65, 1.7)];
}

function ninja(o: Outfit): Costume {
  const dark = tone(o.cloth, -0.02);
  const mask = clay(dark, [egg([0, -0.11, 0.035], [0.215, 0.165, 0.205]), egg([0, -0.1, 0.13], [0.125, 0.115, 0.152]), egg([0, -0.2, 0.09], [0.085, 0.065, 0.08]), dig(slab([0, 0.135, 0.1], [0.4, 0.18, 0.4], 0.02))], { k: 0.03, cell: 0.016 });
  const band = turned([[0.262, 0], [0.281, 0.012], [0.283, 0.055], [0.262, 0.068]], o.trim, { at: [0, 0.105, -0.03], turn: [-0.1, 0, 0] });
  const badge = clay(steel({ ...o, stage: Math.max(2, o.stage) }), [slab([0, 0.165, 0.247], [0.085, 0.034, 0.022], 0.016, [-0.1, 0, 0])], { k: 0.01, cell: 0.012 });
  const head: Object3D[] = [mask, band, badge];
  if (o.stage < 4) {
    head.push(scalp(o), ...strands(o.hair, [
      [[0.16, 0.2, 0.1], [0.28, 0.28, 0.14], [0.39, 0.28, 0.2], 0.085], [[-0.17, 0.2, 0.1], [-0.29, 0.3, 0.13], [-0.36, 0.34, 0.2], 0.085], [[0.03, 0.27, 0.12], [0.1, 0.4, 0.17], [0.2, 0.44, 0.27], 0.11], [[-0.06, 0.28, 0.1], [-0.08, 0.44, 0.14], [-0.02, 0.56, 0.2], 0.115], [[0.12, 0.24, 0], [0.26, 0.38, 0], [0.4, 0.42, 0.04], 0.12],
      [[-0.14, 0.24, 0], [-0.27, 0.38, -0.01], [-0.38, 0.45, 0.03], 0.12], [[0.03, 0.28, -0.08], [0.07, 0.46, -0.12], [0.14, 0.58, -0.14], 0.13], [[-0.09, 0.24, -0.14], [-0.18, 0.4, -0.24], [-0.26, 0.5, -0.3], 0.13],
      [[0.12, 0.16, -0.18], [0.24, 0.25, -0.31], [0.36, 0.3, -0.38], 0.09], [[0, 0.1, -0.24], [-0.02, 0.17, -0.4], [-0.08, 0.27, -0.5], 0.1], [[-0.16, 0.05, -0.16], [-0.27, 0.07, -0.29], [-0.38, 0.13, -0.36], 0.08], [[0.14, 0, -0.18], [0.21, -0.02, -0.31], [0.32, 0.01, -0.39], 0.08],
    ]), ...strands(o.hair, [[[0.22, 0.13, 0.08], [0.262, 0.03, 0.12], [0.235, -0.1, 0.14], 0.042]], true));
  } else {
    head.push(clay(dark, [egg([0, 0.07, -0.04], [0.29, 0.275, 0.275]), limb([0, -0.05, -0.12], [0, -0.16, -0.09], 0.2, 0.18), dig(egg([0, -0.03, 0.27], [0.215, 0.2, 0.23]))], { k: 0.03, cell: 0.017 }),
      ...strands(gold(o), [[[0.05, 0.21, 0.235], [0.19, 0.31, 0.27], [0.25, 0.52, 0.2], 0.045]], true), gem(0.045, magic(o), { at: [0, 0.225, 0.262], size: [1, 1.3, 0.7] }));
  }
  const blade: [number, number] = o.stage === 1 ? [0.5, 0.055] : [0.68 + o.stage * 0.02, 0.062];
  const wrap = clay(o.trim, [egg([0, 1.35, 0.01], [0.165, 0.05, 0.145]), egg([0.02, 1.4, 0.015], [0.145, 0.045, 0.13], [0.1, 0, 0.12])], { k: 0.012, cell: 0.016 });
  return { head, right: sword(o, blade, 0.1), left: o.stage >= 4 ? sword(o, [0.58, 0.058], 0.09) : [], drift: scarf(o), extra: [wrap, ...skirt(o)] };
}

function knight(o: Outfit): Costume {
  const head: Object3D[] = [];
  const fringe: readonly Strand[] = [[[0.07, 0.29, 0.1], [-0.03, 0.31, 0.24], [-0.16, 0.2, 0.27], 0.085], [[0.05, 0.29, 0.1], [0.12, 0.32, 0.22], [0.2, 0.2, 0.245], 0.075], [[0.1, 0.27, 0], [0.24, 0.26, 0.09], [0.28, 0.1, 0.14], 0.075], [[-0.1, 0.27, 0], [-0.24, 0.26, 0.08], [-0.285, 0.08, 0.13], 0.08], [[0, 0.3, 0.05], [0.05, 0.42, 0.1], [0.16, 0.45, 0.12], 0.07]];
  if (o.stage === 1) head.push(scalp(o), ...strands(o.hair, fringe), ...strands(o.hair, [[[0.18, 0.05, -0.16], [0.25, -0.08, -0.18], [0.24, -0.22, -0.14], 0.085], [[0.06, 0.02, -0.24], [0.08, -0.13, -0.27], [0.06, -0.26, -0.2], 0.09]], true));
  else {
    head.push(clay(steel(o), [egg([0, 0.07, -0.035], [0.297, 0.285, 0.29]), limb([0, -0.05, -0.1], [0, -0.17, -0.08], 0.215, 0.215), dig(egg([0, -0.05, 0.29], [0.196, 0.205, 0.235])), dig(slab([0, -0.3, 0.3], [0.13, 0.16, 0.2], 0.05))], { k: 0.03, cell: 0.016 }),
      limbs(gold(o), [[0, 0.17, 0.262], [0, 0.31, 0.16], [0, 0.365, -0.03], [0, 0.29, -0.23], [0, 0.08, -0.33]], 0.028),
      limbs(gold(o), [[-0.2, -0.09, 0.185], [-0.2, 0.06, 0.195], [-0.13, 0.145, 0.24], [0, 0.175, 0.265], [0.13, 0.145, 0.24], [0.2, 0.06, 0.195], [0.2, -0.09, 0.185]], 0.018),
      ...strands("#e5383b", [[[0, 0.35, 0.07], [0, 0.54, 0.05], [0.02, 0.6, -0.2], 0.1], [[0, 0.36, -0.03], [0, 0.55, -0.14], [-0.02, 0.5, -0.42], 0.12], [[0, 0.32, -0.14], [0, 0.42, -0.32], [0.02, 0.26, -0.52], 0.11], [[0, 0.24, -0.24], [0, 0.24, -0.4], [0, 0.04, -0.5], 0.09]]));
  }
  if (o.stage >= 4) for (const s of [-1, 1]) for (const i of [0, 1, 2]) head.push(lock([[s * 0.27, 0.06 - i * 0.05, -0.02], [s * (0.4 - i * 0.02), 0.16 - i * 0.07, -0.08], [s * (0.47 - i * 0.05), 0.42 - i * 0.12, -0.18], ], 0.06, o.stage === 5 ? gold(o) : "#fff6e2", 0.35));
  return { head, right: sword(o, [0.52 + o.stage * 0.05, 0.085 + o.stage * 0.007]), left: o.stage >= 2 ? shield(o) : [], drift: o.stage >= 3 ? cape(o, "#d42f36") : [], extra: skirt(o) };
}

/** Pans de tissu ou de mailles qui tombent de la ceinture. */
function skirt(o: Outfit): Object3D[] {
  return Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2;
    const front = i % 3 === 0;
    const long = front ? 0.15 : 0.105;
    return clay(front || o.stage < 3 ? tone(o.cloth, front ? 0.05 : -0.04) : steel(o), [slab([0, -long * 0.9, 0], [0.098, long, 0.02], 0.02, [-0.2, 0, 0])], { cell: 0.017 }, { at: [Math.sin(a) * 0.185, 0.86, Math.cos(a) * 0.145], turn: [0, a, 0] });
  });
}

/** Mantelet : une petite cape ronde sur les épaules, à la place de l'armure. */
const mantle = (o: Outfit, color: string): Object3D[] => [
  turned([[0.3, 0], [0.33, 0.01], [0.315, 0.07], [0.22, 0.16], [0.12, 0.2], [0.1, 0.24]], color, { at: [0, 1.16, 0], size: [1, 1, 0.74] }), ring(0.322, 0.017, gold(o), { at: [0, 1.17, 0], turn: [Math.PI / 2, 0, 0], size: [1, 0.74, 1] }),
  clay(gold(o), [egg([0, 1.3, 0.13], [0.042, 0.042, 0.026])], { cell: 0.012 }),
];

function wizard(o: Outfit): Costume {
  const tall = 0.44 + o.stage * 0.045;
  const y = 0.15;
  const brim = turned([[0.2, 0], [0.4, -0.018], [0.5, 0.012], [0.515, 0.03], [0.49, 0.042], [0.36, 0.03], [0.2, 0.05]], o.cloth, { at: [0, y, -0.03], turn: [-0.14, 0, 0.04] });
  const hat = clay(o.cloth, [limb([0, y, -0.035], [0, y + 0.13, -0.05], 0.26, 0.21), limb([0, y + 0.13, -0.05], [0.03, y + tall * 0.75, -0.12], 0.21, 0.11), limb([0.03, y + tall * 0.75, -0.12], [0.16, y + tall * 1.12, -0.18], 0.11, 0.06), limb([0.16, y + tall * 1.12, -0.18], [0.31, y + tall * 1.08, -0.17], 0.06, 0.03), dig(slab([0, y - 0.3, 0], [0.5, 0.3, 0.5], 0.01))], { k: 0.06 });
  const head: Object3D[] = [
    scalp(o), brim, hat, turned([[0.24, 0], [0.272, 0.01], [0.262, 0.075], [0.23, 0.085]], gold(o), { at: [0, y + 0.03, -0.035], turn: [-0.12, 0, 0.03] }),
    ...strands(o.hair, [[[0.2, 0.13, 0.08], [0.275, -0.02, 0.09], [0.25, -0.22, 0.12], 0.07], [[0.23, 0.08, -0.06], [0.31, -0.1, -0.08], [0.33, -0.31, -0.06], 0.09], [[0.12, 0.05, -0.2], [0.17, -0.13, -0.26], [0.2, -0.36, -0.24], 0.11], [[0.13, 0.16, 0.19], [0.17, 0.1, 0.23], [0.215, 0.0, 0.2], 0.05]], true),
    ...strands(o.hair, [[[0.05, 0.17, 0.21], [-0.02, 0.12, 0.262], [-0.1, 0.045, 0.255], 0.055], [[0, 0.05, -0.22], [0, -0.15, -0.3], [0.02, -0.4, -0.27], 0.12]]),
  ];
  if (o.stage >= 3) head.push(gem(0.06, magic(o), { at: [0, y + 0.08, 0.25], size: [1, 1.3, 0.7] }));
  const robe = turned([[0, 0.02], [0.33, 0.02], [0.355, 0.04], [0.33, 0.16], [0.27, 0.36], [0.215, 0.58], [0.19, 0.72]], o.cloth, { at: [0, 0.11, 0], size: [1, 1, 0.9] });
  const hem = ring(0.345, 0.022, gold(o), { at: [0, 0.155, 0], turn: [Math.PI / 2, 0, 0], size: [1, 0.9, 1] });
  const sash = drape((u, v) => [(u - 0.5) * (0.1 + v * 0.05), 0.84 - v * 0.6, 0.185 + v * 0.13 + Math.sin(v * 3) * -0.012], gold(o));
  const orb = (x: number, h: number, r: number) => [ball(r, magic(o, 0.8), { at: [x, h, 0.05] }), ring(r * 1.6, 0.008, gold(o), { at: [x, h, 0.05], turn: [1.1, 0.3, 0] })];
  return { head, right: staff(o), left: [], drift: o.stage >= 3 ? cape(o, tone(o.cloth, -0.1)) : [], extra: [robe, hem, sash, ...(o.stage >= 2 ? mantle(o, tone(o.cloth, 0.05)) : []), ...(o.stage >= 4 ? [...orb(-0.62, 1.62, 0.075), ...orb(-0.75, 1.15, 0.05)] : [])] };
}

function wing(s: number, o: Outfit): Object3D[] {
  const veil = paint(o.glow, { glow: 0.3, opacity: 0.68, thin: true });
  const size = 0.6 + o.stage * 0.13;
  const petal = (a: number, long: number, wide: number) => {
    const at = (u: number, v: number): Vec => {
      const w = Math.sin(Math.min(1, v * 1.02) ** 0.75 * Math.PI) * wide * (u - 0.5);
      const r = v * long;
      return [s * (Math.cos(a) * r - Math.sin(a) * w) * size, (Math.sin(a) * r + Math.cos(a) * w) * size, (-0.05 - v * 0.2 + Math.cos(u * 6) * 0.02) * size];
    };
    const rim = Array.from({ length: 25 }, (_, i): Vec => (i <= 12 ? at(0, i / 12) : at(1, (24 - i) / 12)));
    return [drape(at, veil), limbs(paint(o.glow, { glow: 0.6 }), rim, 0.011), limbs(paint("#ffffff", { glow: 0.3 }), [at(0.5, 0.02), at(0.5, 0.4), at(0.5, 0.8)], 0.007)];
  };
  return [...petal(0.85, 0.95, 0.62), ...petal(-0.35, 0.66, 0.5)];
}

function fairy(o: Outfit): Costume {
  const head: Object3D[] = [
    scalp(o), ...strands(o.hair, [[[0.1, 0.26, 0.12], [-0.02, 0.28, 0.25], [-0.17, 0.13, 0.265], 0.09], [[0.1, 0.26, 0.12], [0.17, 0.25, 0.22], [0.235, 0.08, 0.215], 0.075], [[0.02, 0.27, 0.16], [0.02, 0.2, 0.27], [-0.05, 0.1, 0.285], 0.05]]),
    ...strands(o.hair, [[[0.2, 0.15, 0.09], [0.28, -0.02, 0.1], [0.255, -0.2, 0.14], 0.055], [[0.17, 0.3, -0.1], [0.42, 0.34, -0.14], [0.46, -0.08, -0.12], 0.12], [[0.18, 0.28, -0.12], [0.36, 0.2, -0.2], [0.33, -0.2, -0.16], 0.11]], true),
  ];
  for (const s of [-1, 1]) head.push(lock([[s * 0.21, -0.02, 0], [s * 0.33, 0.03, -0.02], [s * 0.43, 0.13, -0.05]], 0.055, o.skin, 0.5), ring(0.06, 0.022, gold(o), { at: [s * 0.2, 0.3, -0.11], turn: [0, Math.PI / 2, s * 0.4] }));
  if (o.stage >= 2) head.push(limbs(gold(o), [[-0.262, 0.14, 0.03], [-0.2, 0.2, 0.2], [0, 0.215, 0.283], [0.2, 0.2, 0.2], [0.262, 0.14, 0.03]], 0.016));
  if (o.stage >= 3) for (const x of [-0.12, 0, 0.12]) head.push(gem(x === 0 ? 0.055 : 0.036, magic(o), { at: [x, 0.255 - Math.abs(x) * 0.15, 0.285 - Math.abs(x) * 0.3], size: [0.8, 1.6, 0.8] }));
  const petals = [...Array.from({ length: 9 }, (_, i) => ({ a: (i / 9) * Math.PI * 2, color: tone(o.cloth, 0.06), long: 0.3 })), ...Array.from({ length: 9 }, (_, i) => ({ a: ((i + 0.5) / 9) * Math.PI * 2, color: o.trim, long: 0.38 }))];
  const petal = petals.map(({ a, color, long }) => lock([[Math.sin(a) * 0.13, 0.87, Math.cos(a) * 0.1], [Math.sin(a) * 0.25, 0.8 - long * 0.35, Math.cos(a) * 0.23], [Math.sin(a) * 0.33, 0.84 - long, Math.cos(a) * 0.31]], 0.085, color, 0.3));
  const collar = Array.from({ length: 10 }, (_, i) => {
    const a = ((i + 0.5) / 10) * Math.PI * 2;
    return lock([[Math.sin(a) * 0.09, 1.33, Math.cos(a) * 0.08], [Math.sin(a) * 0.24, 1.31, Math.cos(a) * 0.17], [Math.sin(a) * 0.36, 1.18, Math.cos(a) * 0.24]], 0.07, i % 2 ? o.trim : tone(o.cloth, 0.08), 0.3);
  });
  return { head, right: wand(o), left: [], drift: [...wing(-1, o), ...wing(1, o)], extra: [...petal, ...(o.stage >= 2 ? collar : [])] };
}

export const COSTUMES: Readonly<Record<HeroKind, (o: Outfit) => Costume>> = { ninja, knight, wizard, fairy };
