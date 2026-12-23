/** Les cinq monstres en 3D. Chaque monde les repeint ; le chef de chaque monde porte une couronne. */
import type { Group, Object3D } from "three";
import type { Monster, MonsterKind } from "@objectif-enfant/core";
import { ball, box, cone, gem, joint, paint, ring, sheet, tube } from "./kit";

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
  { skin: "#5fae4a", detail: "#d8c06a", glow: "#fff27a" }, { skin: "#4a86c9", detail: "#c9e6ff", glow: "#9ff4ff" },
  { skin: "#c9552f", detail: "#ffb347", glow: "#ffe066" }, { skin: "#8a4fc0", detail: "#f09ae0", glow: "#ff9af5" }, { skin: "#4c5568", detail: "#d9483b", glow: "#ff5a4a" },
];

const stare = (hue: Hue, wide: number, r: number): Object3D[] => [-1, 1].flatMap((x) => [
  ball(r, paint(hue.glow, { glow: 0.9 }), { at: [x * wide, 0, 0], size: [1, 1, 0.55] }), ball(r * 0.45, "#160f28", { at: [x * wide * 0.92, 0, r * 0.5], size: [0.8, 1.3, 0.5] }),
  box([r * 1.9, r * 0.5, r * 0.6], hue.skin, { at: [x * wide, r * 0.85, r * 0.2], turn: [0, 0, x * 0.4] }),
]);
const fangs = (wide: number, h: number): Object3D[] => [-1, 1].map((x) => cone(h * 0.36, h, "#fff6e0", { at: [x * wide, 0, 0], turn: [Math.PI, 0, 0] }));

type Parts = { body: Object3D[]; flapL?: Object3D[]; flapR?: Object3D[]; flapAt?: number; hover?: number; top: number };

function slime(h: Hue): Parts {
  return {
    body: [ball(0.62, paint(h.skin, { opacity: 0.88 }), { at: [0, 0.46, 0], size: [1.1, 0.8, 1] }, 2), ball(0.2, paint(h.glow, { glow: 0.5 }), { at: [0.12, 0.36, -0.1] }),
      ball(0.17, h.skin, { at: [0.72, 0.1, 0.2], size: [1, 0.6, 1] }), ball(0.12, h.skin, { at: [-0.72, 0.07, 0.3], size: [1, 0.6, 1] }),
      joint([0, 0.56, 0.52], ...stare(h, 0.2, 0.11)), box([0.36, 0.06, 0.08], "#1c2a18", { at: [0, 0.33, 0.6] }), joint([0, 0.29, 0.63], ...fangs(0.1, 0.1))],
    top: 0.95,
  };
}

function bat(h: Hue): Parts {
  const wing = (x: number) => [sheet([[0, 0.1, 0], [x * 0.45, 0.5, -0.05], [x * 1.05, 0.38, -0.1], [x * 0.86, 0.02, -0.08], [x * 0.62, 0.1, -0.06], [x * 0.46, -0.2, -0.05], [x * 0.24, -0.02, 0]], h.detail),
    tube([0.02, 0.035, 0.62], h.skin, { at: [x * 0.24, 0.3, 0], turn: [0, 0, -x * 0.85] })];
  return {
    body: [ball(0.4, h.skin, { at: [0, 0.5, 0] }), cone(0.13, 0.36, h.skin, { at: [-0.2, 0.92, 0], turn: [0, 0, 0.25] }), cone(0.13, 0.36, h.skin, { at: [0.2, 0.92, 0], turn: [0, 0, -0.25] }),
      joint([0, 0.58, 0.33], ...stare(h, 0.15, 0.09)), joint([0, 0.33, 0.35], ...fangs(0.08, 0.14)), cone(0.06, 0.16, h.detail, { at: [-0.12, 0.08, 0.05], turn: [Math.PI, 0, 0] }), cone(0.06, 0.16, h.detail, { at: [0.12, 0.08, 0.05], turn: [Math.PI, 0, 0] })],
    flapL: wing(-1), flapR: wing(1), flapAt: 0.32, hover: 0.55, top: 0.88,
  };
}

function mushroom(h: Hue): Parts {
  const spots = [[0, 1.37, 0.1], [0.36, 1.2, 0.3], [-0.38, 1.17, 0.28], [0.08, 1.14, 0.54], [-0.2, 1.3, -0.3]] as const;
  return {
    body: [tube([0.32, 0.42, 0.72], "#e9d9b8", { at: [0, 0.46, 0] }), ball(0.68, h.skin, { at: [0, 0.98, -0.04], size: [1.05, 0.62, 1.05] }), tube([0.7, 0.5, 0.1], h.detail, { at: [0, 0.86, -0.04] }),
      ...spots.map((at, i) => ball(0.1 + (i % 2) * 0.03, h.detail, { at, size: [1, 0.7, 1] })), joint([0, 0.52, 0.4], ...stare({ ...h, skin: "#8a6a48" }, 0.15, 0.095)),
      joint([0, 0.32, 0.43], ...fangs(0.07, 0.09)), ball(0.15, "#8a6a48", { at: [-0.2, 0.08, 0.08], size: [1, 0.6, 1.4] }), ball(0.15, "#8a6a48", { at: [0.2, 0.08, 0.08], size: [1, 0.6, 1.4] })],
    flapL: [tube([0.06, 0.05, 0.34], "#e9d9b8", { at: [-0.12, -0.12, 0.05], turn: [0, 0, -0.7] })], flapR: [tube([0.06, 0.05, 0.34], "#e9d9b8", { at: [0.12, -0.12, 0.05], turn: [0, 0, 0.7] })], flapAt: 0.34, top: 1.4,
  };
}

function ghost(h: Hue): Parts {
  const veil = paint(h.detail, { glow: 0.22, opacity: 0.82 });
  const rags = Array.from({ length: 7 }, (_, i) => {
    const a = (i / 7) * Math.PI * 2;
    return cone(0.2, 0.36 + (i % 3) * 0.1, veil, { at: [Math.sin(a) * 0.32, 0.12, Math.cos(a) * 0.32], turn: [Math.PI, 0, 0] });
  });
  return {
    body: [ball(0.45, veil, { at: [0, 0.88, 0] }, 2), tube([0.44, 0.52, 0.62], veil, { at: [0, 0.56, 0] }), ...rags, joint([0, 0.94, 0.38], ...stare({ ...h, skin: "#2a2342" }, 0.17, 0.11)), ball(0.1, "#1a1330", { at: [0, 0.68, 0.44], size: [1, 1.4, 0.4] })],
    flapL: [cone(0.12, 0.46, veil, { at: [-0.16, -0.1, 0.12], turn: [0, 0, 2.2] })], flapR: [cone(0.12, 0.46, veil, { at: [0.16, -0.1, 0.12], turn: [0, 0, -2.2] })], flapAt: 0.44, hover: 0.35, top: 1.28,
  };
}

function golem(h: Hue): Parts {
  const rock = paint("#7b7687");
  const fist = (x: number) => [ball(0.24, rock, { at: [x * 0.08, 0.02, 0] }, 0), tube([0.13, 0.17, 0.4], rock, { at: [x * 0.14, -0.3, 0.04] }), ball(0.27, h.skin, { at: [x * 0.16, -0.6, 0.08] }, 0)];
  return {
    body: [ball(0.58, rock, { at: [0, 0.98, 0], size: [1.15, 0.95, 0.85] }, 0), ball(0.3, h.skin, { at: [0, 1.6, 0.1], size: [1.1, 0.95, 1] }, 0), box([0.3, 0.42, 0.36], rock, { at: [-0.26, 0.24, 0], turn: [0, 0.2, 0.05] }), box([0.3, 0.42, 0.36], rock, { at: [0.26, 0.24, 0], turn: [0, -0.2, -0.05] }),
      gem(0.17, paint(h.glow, { glow: 0.9 }), { at: [0, 1.04, 0.48], size: [1, 1.3, 0.6] }), joint([0, 1.63, 0.38], ...stare(h, 0.12, 0.075)), ball(0.16, h.skin, { at: [-0.4, 1.42, 0], size: [1.2, 0.6, 1] }), ball(0.16, h.skin, { at: [0.4, 1.42, 0], size: [1.2, 0.6, 1] })],
    flapL: fist(-1), flapR: fist(1), flapAt: 0.66, top: 1.88,
  };
}

const BODIES: Readonly<Record<MonsterKind, (h: Hue) => Parts>> = { slime, bat, mushroom, ghost, golem };
/** Hauteur des épaules, où s'accrochent ailes et bras. */
const SHOULDERS: Readonly<Record<MonsterKind, number>> = { slime: 0.4, bat: 0.55, mushroom: 0.5, ghost: 0.72, golem: 1.22 };

function crown(top: number): Group {
  const gold = paint("#ffc94a", { metal: 1, glow: 0.2 });
  const spikes = Array.from({ length: 6 }, (_, i) => cone(0.05, 0.18, gold, { at: [Math.sin((i / 6) * Math.PI * 2) * 0.2, 0.1, Math.cos((i / 6) * Math.PI * 2) * 0.2] }));
  return joint([0, top, 0.05], ring(0.2, 0.04, gold, { turn: [Math.PI / 2, 0, 0] }), ...spikes);
}

export function buildMonster({ kind, boss, world }: Pick<Monster, "kind" | "boss" | "world">): MonsterModel {
  const parts = BODIES[kind](HUES[world % HUES.length] as Hue);
  const wide = parts.flapAt ?? 0;
  const flapL = joint([-wide, SHOULDERS[kind], 0], ...(parts.flapL ?? []));
  const flapR = joint([wide, SHOULDERS[kind], 0], ...(parts.flapR ?? []));
  const body = joint([0, 0, 0], ...parts.body, flapL, flapR, ...(boss ? [crown(parts.top)] : []));
  return { root: joint([0, 0, 0], body), body, flapL, flapR, hover: parts.hover ?? 0 };
}
