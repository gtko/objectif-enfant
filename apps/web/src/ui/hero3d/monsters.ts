/** Les cinq monstres en 3D. Chaque monde les repeint ; le chef de chaque monde porte une couronne. */
import type { Group, Object3D } from "three";
import type { Monster, MonsterKind } from "@objectif-enfant/core";
import { ball, clay, cone, drape, gem, joint, limbs, lock, paint, put, ring, tone, turned, type Vec } from "./kit";
import { dig, egg, limb, slab } from "./sculpt";

export interface MonsterModel {
  readonly root: Group;
  readonly body: Group;
  /** Ailes ou poings : ce qui bat pendant que le monstre attend. */
  readonly flapL: Group;
  readonly flapR: Group;
  /** Hauteur de vol au repos (0 = posé au sol). */
  readonly hover: number;
}

/** Couleurs par monde : peau, détail, lueur des yeux. Au-delà du dernier, on recommence. */
interface Hue { skin: string; detail: string; glow: string }
const HUES: readonly Hue[] = [
  { skin: "#5fd23c", detail: "#ffd65a", glow: "#fff27a" }, { skin: "#3f9bf0", detail: "#c4ecff", glow: "#9ff4ff" },
  { skin: "#ff6a35", detail: "#ffc247", glow: "#ffe066" }, { skin: "#a855f0", detail: "#ff9ae6", glow: "#ff9af5" }, { skin: "#5a6a8c", detail: "#ff5548", glow: "#ff5a4a" },
];

/** Deux gros yeux brillants sous des paupières méchantes. */
const stare = (hue: Hue, wide: number, r: number): Object3D[] => [-1, 1].flatMap((x) => [
  ball(r, paint("#fffdf0", { glow: 0.25 }), { at: [x * wide, 0, 0], size: [1, 1.08, 0.7] }), ball(r * 0.62, paint(hue.glow, { glow: 0.45 }), { at: [x * wide * 0.92, -r * 0.05, r * 0.37], size: [1, 1.15, 0.6] }),
  ball(r * 0.34, "#160f28", { at: [x * wide * 0.9, -r * 0.05, r * 0.62], size: [0.75, 1.35, 0.5] }), ball(r * 0.15, paint("#ffffff", { glow: 1 }), { at: [x * wide * 0.9 + r * 0.2, r * 0.28, r * 0.78] }),
  put(clay(tone(hue.skin, -0.08), [egg([0, 0, 0], [r * 1.25, r * 0.36, r * 0.75])], { cell: r * 0.17 }), { at: [x * wide, r * 0.8, r * 0.2], turn: [0.2, 0, x * 0.42] }),
]);
/** Gueule ouverte, langue et crocs : [largeur, hauteur]. */
const maw = ([w, h]: readonly [number, number], teeth = 2): Object3D[] => [
  ball(1, "#3a0f2a", { size: [w, h, 0.05] }), ball(1, "#ff6f86", { at: [0, -h * 0.45, 0.022], size: [w * 0.6, h * 0.42, 0.04] }),
  ...Array.from({ length: teeth }, (_, i) => cone(h * 0.24, h * 0.75, "#fffaf0", { at: [((i + 0.5) / teeth - 0.5) * w * 1.35, h * 0.52, 0.045], turn: [Math.PI, 0, 0] })),
];

type Parts = { body: Object3D[]; flapL?: Object3D[]; flapR?: Object3D[]; flapAt?: number; hover?: number; top: number };

function slime(h: Hue): Parts {
  const blob = clay(h.skin, [egg([0, 0.42, 0], [0.56, 0.44, 0.52]), egg([0.04, 0.78, -0.02], [0.27, 0.24, 0.26]), egg([0, 0.12, 0], [0.7, 0.14, 0.64]), egg([0.66, 0.1, 0.25], [0.18, 0.11, 0.16]), egg([-0.62, 0.09, 0.34], [0.15, 0.1, 0.15]), limb([0.06, 0.95, -0.02], [0.2, 1.12, -0.03], 0.1, 0.045)], { k: 0.18, cell: 0.036 });
  const shine = [[-0.27, 0.86, 0.33, 0.08], [-0.36, 0.72, 0.34, 0.04], [0.42, 0.62, 0.29, 0.05]] as const;
  return {
    body: [blob, ...shine.map(([x, y, z, r]) => ball(r, paint("#ffffff", { glow: 0.5, opacity: 0.75 }), { at: [x, y, z], size: [1, 0.7, 0.4] })), joint([0, 0.6, 0.47], ...stare(h, 0.19, 0.125)), joint([0, 0.32, 0.535], ...maw([0.24, 0.12]))],
    top: 0.96,
  };
}

/** Aile de cuir tendue entre des doigts arqués. */
function leather(s: number, h: Hue): Object3D[] {
  const at = (u: number, v: number): Vec => {
    const tip: Vec = [1.12 * Math.sin(0.35 + u * 1.45), 0.68 * Math.cos(0.35 + u * 1.75), -0.12];
    const r = v * (1 - 0.13 * Math.abs(Math.sin(u * Math.PI * 3)));
    return [s * tip[0] * r, tip[1] * r + 0.06, tip[2] * v + Math.sin(v * 3) * 0.05];
  };
  const bones = [0, 1 / 3, 2 / 3, 1].map((u) => limbs(tone(h.skin, -0.1), [at(u, 0), at(u, 0.5), at(u, 1)], 0.022));
  return [drape(at, tone(h.detail, -0.06)), ...bones];
}

function bat(h: Hue): Parts {
  const ear = (s: number) => [lock([[s * 0.16, 0.76, 0], [s * 0.27, 0.98, -0.01], [s * 0.33, 1.2, -0.04]], 0.14, h.skin, 0.5), lock([[s * 0.17, 0.78, 0.05], [s * 0.26, 0.96, 0.05], [s * 0.31, 1.1, 0.01]], 0.08, h.detail, 0.4)];
  const foot = (s: number) => clay(h.detail, [-0.05, 0, 0.05].map((x) => limb([s * 0.14, 0.14, 0.05], [s * 0.14 + x, 0.03, 0.11], 0.035, 0.02)), { k: 0.02, cell: 0.014 });
  return {
    body: [clay(h.skin, [egg([0, 0.5, 0], [0.4, 0.38, 0.36]), egg([0, 0.68, 0.02], [0.3, 0.22, 0.28])], { k: 0.1, cell: 0.032 }), clay(tone(h.skin, 0.16), [egg([0, 0.36, 0.16], [0.24, 0.22, 0.2])], { cell: 0.025 }), ...ear(-1), ...ear(1),
      ...strandsOf(h.skin), joint([0, 0.63, 0.31], ...stare(h, 0.145, 0.115)), joint([0, 0.4, 0.355], ...maw([0.15, 0.09])), foot(-1), foot(1)],
    flapL: leather(-1, h), flapR: leather(1, h), flapAt: 0.3, hover: 0.55, top: 0.9,
  };
}
/** Touffe de poils sur la tête. */
const strandsOf = (color: string): Object3D[] => [-0.09, 0, 0.09].map((x) => lock([[x, 0.84, 0.08], [x * 1.6, 0.98, 0.12], [x * 2, 1.02, 0.24]], 0.055, tone(color, -0.06), 0.6));

function mushroom(h: Hue): Parts {
  const cream = "#ffe9c4";
  const cap = turned([[0.2, 0.86], [0.52, 0.83], [0.72, 0.85], [0.775, 0.91], [0.755, 1.02], [0.64, 1.2], [0.44, 1.36], [0.2, 1.45], [0, 1.47]], h.skin, { size: [1, 1, 0.96] });
  const spots: readonly (readonly [number, number, number])[] = [[0.3, 0.35, 0.13], [-0.75, 0.62, 0.15], [0.95, 0.85, 0.12], [2.4, 0.6, 0.14], [-2.2, 0.75, 0.13], [0.1, 0.98, 0.09]];
  const dots = spots.map(([a, down, r]) => {
    const at: Vec = [Math.sin(a) * Math.sin(down * 1.45) * 0.755, 0.9 + Math.cos(down * 1.45) * 0.555, Math.cos(a) * Math.sin(down * 1.45) * 0.73];
    const dot = ball(r, h.detail, { at, size: [1, 1, 0.35] });
    dot.lookAt(at[0] * 2, 0.7 + (at[1] - 0.7) * 2, at[2] * 2);
    return dot;
  });
  const hand = (s: number) => [clay(cream, [limb([0, 0, 0], [s * 0.2, -0.1, 0.06], 0.065, 0.06), egg([s * 0.25, -0.12, 0.08], [0.085, 0.085, 0.085])], { k: 0.04, cell: 0.02 })];
  return {
    body: [clay(cream, [egg([0, 0.44, 0], [0.4, 0.34, 0.37]), limb([0, 0.6, 0], [0, 0.88, 0], 0.32, 0.3)], { k: 0.1, cell: 0.032 }), cap, ...dots, joint([0, 0.62, 0.34], ...stare({ ...h, skin: h.skin }, 0.14, 0.11)), joint([0, 0.37, 0.365], ...maw([0.14, 0.08])),
      ...[-1, 1].map((s) => clay(tone(h.skin, -0.12), [egg([s * 0.19, 0.08, 0.08], [0.16, 0.1, 0.22])], { cell: 0.024 }))],
    flapL: hand(-1), flapR: hand(1), flapAt: 0.36, top: 1.44,
  };
}

function ghost(h: Hue): Parts {
  const veil = tone(h.detail, 0.05);
  const rags = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2;
    return limb([Math.sin(a) * 0.32, 0.42, Math.cos(a) * 0.3], [Math.sin(a) * 0.44, 0.06 + (i % 2) * 0.1, Math.cos(a) * 0.4], 0.14, 0.045);
  });
  const sheet = clay(paint(veil, { glow: 0.14 }), [egg([0, 0.86, 0], [0.42, 0.42, 0.4]), limb([0, 0.78, 0], [0, 0.45, 0], 0.4, 0.4), ...rags, limb([0, 1.18, -0.05], [0.12, 1.38, -0.16], 0.14, 0.04)], { k: 0.1, cell: 0.032 });
  const arm = (s: number) => [clay(paint(veil, { glow: 0.14 }), [limb([0, 0, 0], [s * 0.26, -0.03, 0.14], 0.12, 0.1), limb([s * 0.26, -0.03, 0.14], [s * 0.37, 0.06, 0.2], 0.07, 0.03), limb([s * 0.24, -0.05, 0.16], [s * 0.32, -0.1, 0.27], 0.07, 0.03)], { k: 0.05, cell: 0.024 })];
  const cheeks = [-1, 1].map((s) => ball(0.055, paint("#ff8fb0", { opacity: 0.7 }), { at: [s * 0.28, 0.72, 0.315], size: [1.2, 0.7, 0.3] }));
  return {
    body: [sheet, ...cheeks, joint([0, 0.92, 0.35], ...stare({ ...h, skin: tone(h.detail, -0.12) }, 0.155, 0.12)), joint([0, 0.64, 0.41], ...maw([0.11, 0.14]))],
    flapL: arm(-1), flapR: arm(1), flapAt: 0.36, hover: 0.35, top: 1.26,
  };
}

function golem(h: Hue): Parts {
  const rock = "#8b86a6";
  const crack = paint(h.glow, { glow: 0.9 });
  const knuckles = (s: number) => [-0.1, 0, 0.1].map((z) => slab([s * 0.2, -0.72, 0.1 + z], [0.12, 0.09, 0.055], 0.045));
  const arm = (s: number) => [
    clay(rock, [slab([s * 0.1, 0.02, 0], [0.24, 0.21, 0.23], 0.11, [0.1, 0.2, s * 0.25])], { cell: 0.03 }), clay(tone(rock, -0.08), [limb([s * 0.14, -0.1, 0.02], [s * 0.18, -0.4, 0.05], 0.12, 0.13)], { cell: 0.028 }),
    clay(rock, [slab([s * 0.19, -0.56, 0.08], [0.21, 0.21, 0.21], 0.09, [0, 0.15, s * 0.05]), ...knuckles(s)], { k: 0.035, cell: 0.027 }), ring(0.2, 0.028, crack, { at: [s * 0.18, -0.37, 0.06], turn: [Math.PI / 2, 0, 0] }),
  ];
  const leg = (s: number) => clay(rock, [slab([s * 0.25, 0.27, 0], [0.16, 0.2, 0.17], 0.08), slab([s * 0.27, 0.09, 0.05], [0.2, 0.1, 0.24], 0.07)], { k: 0.05, cell: 0.03 });
  const chest = clay(rock, [slab([0, 1.08, 0], [0.6, 0.36, 0.37], 0.2, [0.12, 0, 0]), slab([0, 0.68, 0], [0.36, 0.26, 0.28], 0.13), dig(egg([0, 1.05, 0.44], [0.19, 0.2, 0.12]))], { k: 0.08, cell: 0.036 });
  const moss = [[-0.34, 1.4, 0.05, 0.24], [0.4, 1.38, -0.05, 0.2], [0.05, 1.42, -0.12, 0.25]] as const;
  return {
    body: [chest, leg(-1), leg(1), clay(tone(h.skin, -0.04), moss.map(([x, y, z, r]) => egg([x, y, z], [r, 0.08, r * 0.9])), { k: 0.05, cell: 0.028 }), gem(0.16, crack, { at: [0, 1.05, 0.39], size: [1, 1.25, 0.6] }),
      clay(rock, [slab([0, 1.62, 0.12], [0.27, 0.22, 0.23], 0.11), slab([0, 1.47, 0.2], [0.23, 0.09, 0.2], 0.06)], { k: 0.03, cell: 0.026 }), joint([0, 1.65, 0.33], ...stare({ ...h, skin: tone(rock, -0.1) }, 0.12, 0.085)), joint([0, 1.475, 0.39], ...maw([0.13, 0.04], 4)),
      limbs(crack, [[-0.36, 1.2, 0.35], [-0.27, 1.08, 0.385], [-0.33, 0.97, 0.36]], 0.014), limbs(crack, [[0.4, 1.0, 0.34], [0.31, 1.1, 0.38], [0.36, 1.23, 0.34]], 0.014)],
    flapL: arm(-1), flapR: arm(1), flapAt: 0.66, top: 1.82,
  };
}

const BODIES: Readonly<Record<MonsterKind, (h: Hue) => Parts>> = { slime, bat, mushroom, ghost, golem };
/** Hauteur des épaules, où s'accrochent ailes et bras. */
const SHOULDERS: Readonly<Record<MonsterKind, number>> = { slime: 0.4, bat: 0.55, mushroom: 0.55, ghost: 0.7, golem: 1.22 };

function crown(top: number): Group {
  const metal = paint("#ffc93c", { metal: 1, glow: 0.1 });
  const spikes = Array.from({ length: 6 }, (_, i) => {
    const [x, z] = [Math.sin((i / 6) * Math.PI * 2), Math.cos((i / 6) * Math.PI * 2)];
    return [lock([[x * 0.2, 0.05, z * 0.2], [x * 0.225, 0.14, z * 0.225], [x * 0.25, 0.27, z * 0.25]], 0.075, metal, 0.4), ball(0.026, paint(i % 2 ? "#ff4d5e" : "#4fe3ff", { glow: 0.4 }), { at: [x * 0.222, 0.045, z * 0.222] })];
  });
  return joint([0, top, 0.03], turned([[0.185, 0], [0.215, 0], [0.22, 0.09], [0.19, 0.09], [0.185, 0]], metal), ...spikes.flat());
}

export function buildMonster({ kind, boss, world }: Pick<Monster, "kind" | "boss" | "world">): MonsterModel {
  const parts = BODIES[kind](HUES[world % HUES.length] as Hue);
  const wide = parts.flapAt ?? 0;
  const flapL = joint([-wide, SHOULDERS[kind], 0], ...(parts.flapL ?? []));
  const flapR = joint([wide, SHOULDERS[kind], 0], ...(parts.flapR ?? []));
  const body = joint([0, 0, 0], ...parts.body, flapL, flapR, ...(boss ? [crown(parts.top)] : []));
  return { root: joint([0, 0, 0], body), body, flapL, flapR, hover: parts.hover ?? 0 };
}
