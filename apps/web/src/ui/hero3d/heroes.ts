/** Les quatre héros en 3D : un même corps articulé, un costume par personnage, et un équipement qui grandit à chaque apparence. */
import type { Group, Object3D } from "three";
import type { HeroKind } from "@objectif-enfant/core";
import { ball, box, cone, gem, joint, paint, put, ring, sheet, tube, type Vec } from "./kit";

export interface HeroModel {
  readonly root: Group;
  readonly body: Group;
  readonly head: Group;
  readonly armL: Group;
  readonly armR: Group;
  readonly legL: Group;
  readonly legR: Group;
  readonly eyes: Group;
  /** Ce que tiennent les mains : posé quand le héros dort. */
  readonly gear: readonly Group[];
  /** Cape, écharpe ou ailes : ce qui flotte. */
  readonly drift: Group;
  /** Halo de la dernière apparence, vide avant. */
  readonly aura: Group;
}

/** Couleurs d'un héros, de sa première à sa cinquième apparence. */
interface Wardrobe {
  readonly skin: string;
  readonly hair: string;
  readonly cloth: readonly string[];
  readonly trim: readonly string[];
  readonly metal: readonly string[];
  readonly glow: string;
}

const WARDROBES: Readonly<Record<HeroKind, Wardrobe>> = {
  ninja: {
    skin: "#e8b48c", hair: "#2a1d1a", glow: "#5fe0ff",
    cloth: ["#5d6480", "#343c60", "#2a3157", "#222747", "#1c1c3a"],
    trim: ["#a08a6a", "#d8432f", "#d8432f", "#f0a92e", "#ffc94a"],
    metal: ["#a9764a", "#c9d3e6", "#c9d3e6", "#dfe6f5", "#8feaff"],
  },
  knight: {
    skin: "#edbd96", hair: "#8a4b24", glow: "#ffd76a",
    cloth: ["#8c6a45", "#7a3b35", "#2f5aa0", "#2850a0", "#7a2338"],
    trim: ["#5d4630", "#c79a4b", "#d9a441", "#ffc94a", "#ffe08a"],
    metal: ["#a9764a", "#a7b0bf", "#c4cddc", "#d9e1ef", "#ffcf5c"],
  },
  wizard: {
    skin: "#c98d63", hair: "#e9e4f5", glow: "#b98cff",
    cloth: ["#6f6a9c", "#4d49a8", "#3f3aa6", "#4a2b9c", "#2d1c78"],
    trim: ["#a08a6a", "#c79a4b", "#e5b04a", "#ffc94a", "#ffe08a"],
    metal: ["#8a6240", "#8a6240", "#b3a4e6", "#d9a441", "#ffcf5c"],
  },
  fairy: {
    skin: "#f0c3a2", hair: "#c8562e", glow: "#8dffb8",
    cloth: ["#7fa35a", "#4f9a55", "#2f8f6a", "#22808a", "#2b5fa8"],
    trim: ["#a08a6a", "#e58fb0", "#f2a0c4", "#ffc94a", "#ffe9a8"],
    metal: ["#a9764a", "#c79a4b", "#d9a441", "#ffc94a", "#fff0b8"],
  },
};

/** Tenue portée à une apparence donnée. */
interface Outfit { stage: number; skin: string; hair: string; cloth: string; trim: string; metal: string; glow: string }

function outfit(kind: HeroKind, stage: number): Outfit {
  const w = WARDROBES[kind];
  const at = (list: readonly string[]) => list[Math.min(list.length, Math.max(1, stage)) - 1] as string;
  return { stage, skin: w.skin, hair: w.hair, glow: w.glow, cloth: at(w.cloth), trim: at(w.trim), metal: at(w.metal) };
}

const steel = (o: Outfit) => paint(o.metal, { metal: o.metal.startsWith("#a976") ? 0 : 1, glow: o.stage === 5 ? 0.25 : 0 });
const magic = (o: Outfit, glow = 1.1) => paint(o.glow, { glow });

function eyes(): Group {
  const side = (x: number) => [ball(0.045, "#1a1330", { at: [x, 0, 0], size: [1, 1.45, 0.6] }), ball(0.016, paint("#ffffff", { glow: 0.9 }), { at: [x + 0.014, 0.03, 0.03] })];
  return joint([0, 0.0, 0.275], ...side(-0.105), ...side(0.105));
}

function leg(x: number, o: Outfit): Group {
  const boot = o.stage >= 3 ? steel(o) : paint("#4a3426");
  return joint([x, 0.66, 0], tube([0.115, 0.095, 0.42], o.cloth, { at: [0, -0.2, 0] }), tube([0.11, 0.125, 0.24], boot, { at: [0, -0.48, 0] }),
    box([0.2, 0.12, 0.32], boot, { at: [0, -0.59, 0.06] }));
}

const HAND: Vec = [0, -0.45, 0.04];

function arm(x: number, o: Outfit, held: Group): Group {
  const parts: Object3D[] = [tube([0.1, 0.085, 0.36], o.cloth, { at: [0, -0.17, 0] }), ball(0.095, o.skin, { at: [0, -0.44, 0] })];
  if (o.stage >= 2) parts.push(tube([0.1, 0.09, 0.17], o.stage >= 3 ? steel(o) : paint(o.trim), { at: [0, -0.32, 0] }));
  if (o.stage >= 3) {
    parts.push(ball(0.16 + o.stage * 0.012, steel(o), { at: [x * 0.12, 0.03, 0], size: [1.1, 0.8, 1.1] }));
    if (o.stage >= 4) parts.push(cone(0.06, 0.2, paint(o.trim, { metal: 1 }), { at: [x * 0.36, 0.16, 0], turn: [0, 0, -x * 1.6] }));
  }
  return joint([x, 1.2, 0], ...parts, held);
}

/** Torse : tunique, ceinture et boucle, plastron dès la troisième apparence. */
function torso(o: Outfit): Object3D[] {
  const parts: Object3D[] = [
    tube([0.27, 0.215, 0.56], o.cloth, { at: [0, 0.98, 0], size: [1, 1, 0.78] }),
    tube([0.235, 0.27, 0.12], o.trim, { at: [0, 0.73, 0], size: [1, 1, 0.82] }),
    box([0.11, 0.1, 0.05], paint(o.trim, { metal: 1, glow: 0.15 }), { at: [0, 0.73, 0.22] }),
    tube([0.1, 0.12, 0.12], o.skin, { at: [0, 1.29, 0] }),
  ];
  if (o.stage >= 3) parts.push(tube([0.285, 0.235, 0.34], steel(o), { at: [0, 1.08, 0], size: [1, 1, 0.84] }));
  if (o.stage >= 4) parts.push(gem(0.075, magic(o), { at: [0, 1.1, 0.25], size: [1, 1.3, 0.6] }));
  return parts;
}

/** Arme tenue en garde : la pointe vers le haut et un peu vers l'extérieur. */
const GUARD: Vec = [-0.75, 0.35, 0];

/** Épée : [longueur, largeur]. Les lames brillent à la dernière apparence. */
function sword(o: Outfit, long: number, wide: number): Object3D[] {
  const blade = o.stage === 5 ? magic(o, 0.9) : steel(o);
  return [put(joint([0, 0, 0],
    tube([0.03, 0.03, 0.2], "#4a2f22", { turn: [Math.PI / 2, 0, 0] }), box([wide * 2.6, 0.05, 0.05], paint(o.trim, { metal: 1 }), { at: [0, 0, 0.12] }),
    box([wide, 0.028, long], blade, { at: [0, 0, 0.14 + long / 2] }), cone(wide * 0.62, 0.16, blade, { at: [0, 0, 0.2 + long], turn: [Math.PI / 2, 0, 0], size: [0.9, 1, 0.3] }),
  ), { turn: GUARD })];
}

function shield(o: Outfit): Object3D[] {
  const wood = o.stage < 3;
  return [
    tube([0.27, 0.27, 0.05], wood ? paint("#7d5535") : steel(o), { at: [0, 0.05, 0.12], turn: [Math.PI / 2, 0, 0] }),
    ring(0.27, 0.03, paint(o.trim, { metal: 1 }), { at: [0, 0.05, 0.13] }), gem(0.09, o.stage >= 4 ? magic(o) : paint(o.trim, { metal: 1 }), { at: [0, 0.05, 0.17] }),
  ];
}

function staff(o: Outfit): Object3D[] {
  const size = 0.08 + o.stage * 0.016;
  const parts: Object3D[] = [tube([0.028, 0.034, 1.5], paint(o.metal, { metal: o.stage >= 4 ? 1 : 0 }), { at: [0, 0.18, 0.04] }), gem(size, magic(o), { at: [0, 1.06, 0.04], size: [1, 1.5, 1] })];
  if (o.stage >= 2) parts.push(ring(size * 1.5, 0.022, paint(o.trim, { metal: 1 }), { at: [0, 1.06, 0.04] }));
  return parts;
}

function wand(o: Outfit): Object3D[] {
  return [put(joint([0, 0, 0], tube([0.016, 0.026, 0.5], o.metal, { at: [0, 0, 0.22], turn: [Math.PI / 2, 0, 0] }), gem(0.07 + o.stage * 0.012, magic(o), { at: [0, 0, 0.54] })), { turn: GUARD })];
}

function cape(o: Outfit): Object3D[] {
  const long = 0.55 + o.stage * 0.07;
  const cut: Vec[] = [[-0.24, 0, 0], [0.24, 0, 0], [0.4, -long * 0.94, -0.2], [0.16, -long * 1.05, -0.26], [-0.12, -long * 0.96, -0.26], [-0.4, -long * 1.04, -0.2]];
  return [sheet(cut, paint(o.stage === 5 ? o.trim : "#a32a2f"))];
}

interface Costume { head: Object3D[]; right: Object3D[]; left: Object3D[]; drift: Object3D[]; extra: Object3D[] }

const skull = (o: Outfit): Object3D => ball(0.3, o.skin, { size: [1, 1.04, 0.96] }, 2);

function ninja(o: Outfit): Costume {
  const cloth = paint(o.cloth);
  const tail = (x: number, long: number) => sheet([[x, 0, 0], [x + 0.13, 0, 0], [x + 0.24, -long, -0.34], [x + 0.02, -long * 0.92, -0.38]], o.trim);
  const head = [
    skull(o), ball(0.33, cloth, { at: [0, 0.075, -0.055], size: [1, 1, 0.98] }, 2), tube([0.27, 0.2, 0.2], cloth, { at: [0, -0.17, 0.045] }),
    tube([0.335, 0.335, 0.085], o.trim, { at: [0, 0.14, -0.005] }), box([0.24, 0.1, 0.03], paint(o.stage === 1 ? "#8a8fa3" : o.metal, { metal: 1 }), { at: [0, 0.14, 0.32] }),
  ];
  if (o.stage >= 4) for (const x of [-1, 1]) head.push(cone(0.05, 0.3, paint(o.trim, { metal: 1 }), { at: [x * 0.16, 0.34, 0.24], turn: [0.25, 0, -x * 0.6] }));
  const wood = o.stage === 1;
  return {
    head, right: sword(o, wood ? 0.55 : 0.7, wood ? 0.06 : 0.055), left: o.stage >= 4 ? sword(o, 0.6, 0.05) : [], drift: [tail(-0.14, 0.6), tail(0.02, 0.44)],
    extra: [ring(0.17, 0.075, o.trim, { at: [0, 1.31, 0], turn: [Math.PI / 2, 0, 0] })],
  };
}

function knight(o: Outfit): Costume {
  const plate = steel(o);
  const head: Object3D[] = [skull(o)];
  if (o.stage === 1) head.push(ball(0.33, o.hair, { at: [0, 0.1, -0.06], size: [1, 0.9, 1] }), cone(0.1, 0.2, o.hair, { at: [0.08, 0.36, 0.14], turn: [0.9, 0, -0.4] }));
  else {
    head.push(ball(0.345, plate, { at: [0, 0.1, -0.045], size: [1, 0.98, 1] }, 2), tube([0.355, 0.355, 0.07], paint(o.trim, { metal: 1 }), { at: [0, 0.13, 0] }),
      box([0.05, 0.2, 0.04], paint(o.trim, { metal: 1 }), { at: [0, 0.03, 0.325] }));
    head.push(sheet([[0, 0.42, 0.18], [0, 0.56 + o.stage * 0.02, 0], [0, 0.5, -0.32], [0, 0.18, -0.48], [0, 0.24, -0.3]], paint("#c23a35")));
  }
  if (o.stage >= 4) for (const x of [-1, 1]) head.push(sheet([[x * 0.33, 0.1, 0], [x * 0.52, 0.48, -0.1], [x * 0.47, 0.28, -0.12], [x * 0.56, 0.24, -0.14], [x * 0.42, 0.06, -0.08]], paint("#fff3d6", { glow: 0.15 })));
  return { head, right: sword(o, 0.5 + o.stage * 0.06, 0.09 + o.stage * 0.008), left: o.stage >= 2 ? shield(o) : [], drift: o.stage >= 3 ? cape(o) : [], extra: [] };
}

function wizard(o: Outfit): Costume {
  const tall = 0.5 + o.stage * 0.05;
  const head: Object3D[] = [
    skull(o), ball(0.32, o.hair, { at: [0, 0.03, -0.09], size: [1.04, 1.06, 0.9] }), tube([0.5, 0.52, 0.045], o.cloth, { at: [0, 0.2, -0.02], turn: [-0.1, 0, 0] }),
    tube([0.17, 0.33, tall * 0.62], o.cloth, { at: [0, 0.2 + tall * 0.3, -0.04], turn: [-0.12, 0, 0] }), cone(0.17, tall * 0.7, o.cloth, { at: [0.05, 0.2 + tall * 0.88, -0.13], turn: [-0.45, 0, -0.35] }),
    tube([0.335, 0.345, 0.08], paint(o.trim, { metal: 1 }), { at: [0, 0.26, -0.02], turn: [-0.1, 0, 0] }),
  ];
  if (o.stage >= 3) head.push(gem(0.07, magic(o), { at: [0, 0.29, 0.34] }));
  const orbs = o.stage >= 4 ? [ball(0.075, magic(o), { at: [-0.7, 1.5, 0.1] }), ball(0.055, magic(o), { at: [0.72, 1.75, -0.2] })] : [];
  return {
    head, right: staff(o), left: [], drift: o.stage >= 4 ? cape(o) : [],
    extra: [tube([0.23, 0.4, 0.6], o.cloth, { at: [0, 0.45, 0] }), tube([0.405, 0.42, 0.06], o.trim, { at: [0, 0.17, 0] }), box([0.09, 0.56, 0.03], o.trim, { at: [0, 0.44, 0.3], turn: [-0.28, 0, 0] }), ...orbs],
  };
}

function fairy(o: Outfit): Costume {
  const grow = 0.62 + o.stage * 0.12;
  const veil = paint(o.glow, { glow: 0.35, opacity: 0.72 });
  const wing = (x: number) => [
    sheet([[0, 0, 0], [x * 0.3, 0.52, -0.08], [x * 0.78, 0.72, -0.14], [x * 0.86, 0.32, -0.16], [x * 0.5, 0, -0.1]], veil, { size: grow }),
    sheet([[0, 0, 0], [x * 0.52, -0.04, -0.12], [x * 0.62, -0.38, -0.16], [x * 0.24, -0.46, -0.1]], veil, { size: grow }),
  ];
  const head: Object3D[] = [
    skull(o), ball(0.33, o.hair, { at: [0, 0.08, -0.07], size: [1.04, 1, 0.98] }), ball(0.15, o.hair, { at: [0, 0.4, -0.14] }), cone(0.11, 0.34, o.hair, { at: [-0.29, -0.14, 0.02], turn: [Math.PI, 0, 0.1] }),
    cone(0.11, 0.34, o.hair, { at: [0.29, -0.14, 0.02], turn: [Math.PI, 0, -0.1] }),
  ];
  for (const x of [-1, 1]) head.push(cone(0.055, 0.26, o.skin, { at: [x * 0.37, 0.05, 0.03], turn: [0, 0, -x * 1.2] }));
  if (o.stage >= 2) head.push(ring(0.31, 0.024, paint(o.trim, { metal: 1 }), { at: [0, 0.17, -0.03], turn: [Math.PI / 2 - 0.1, 0, 0] }));
  if (o.stage >= 3) for (const x of [-0.14, 0, 0.14]) head.push(gem(x === 0 ? 0.075 : 0.05, magic(o), { at: [x, 0.24, 0.27 - Math.abs(x) * 0.2], size: [0.8, 1.5, 0.8] }));
  const leaves = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2;
    return cone(0.13, 0.36, i % 2 ? o.cloth : o.trim, { at: [Math.sin(a) * 0.23, 0.56, Math.cos(a) * 0.2], turn: [Math.PI - Math.cos(a) * 0.35, 0, Math.sin(a) * 0.35] });
  });
  return { head, right: wand(o), left: [], drift: [...wing(-1), ...wing(1)], extra: leaves };
}

const COSTUMES: Readonly<Record<HeroKind, (o: Outfit) => Costume>> = { ninja, knight, wizard, fairy };

function halo(o: Outfit): Object3D[] {
  if (o.stage < 5) return [];
  const shards = Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2;
    return gem(0.06, magic(o), { at: [Math.sin(a) * 0.95, 0.3 + (i % 3) * 0.4, Math.cos(a) * 0.95], size: [0.7, 1.7, 0.7] });
  });
  return [ring(0.72, 0.025, magic(o), { at: [0, 0.03, 0], turn: [Math.PI / 2, 0, 0] }), ...shards];
}

/** Construit un héros de 1 (débutant) à 5 (légende), debout, tourné vers la caméra. */
export function buildHero(kind: HeroKind, stage: number): HeroModel {
  const o = outfit(kind, stage);
  const costume = COSTUMES[kind](o);
  const look = eyes();
  const smile = ring(0.05, 0.011, "#7a2f2a", { at: [0, -0.115, 0.265], size: [1.1, 0.5, 0.4] });
  const head = joint([0, 1.58, 0], ...costume.head, look, ...(kind === "ninja" ? [] : [smile]));
  const gear = [joint(HAND, ...costume.left), joint(HAND, ...costume.right)] as const;
  const armL = arm(-0.36, o, gear[0]);
  const armR = arm(0.36, o, gear[1]);
  const drift = joint([0, 1.28, -0.2], ...costume.drift);
  const body = joint([0, 0, 0], ...torso(o), ...costume.extra, head, armL, armR, drift);
  const legL = leg(-0.13, o);
  const legR = leg(0.13, o);
  const aura = joint([0, 0, 0], ...halo(o));
  const root = joint([0, 0, 0], body, legL, legR, aura);
  root.scale.setScalar(0.84 + stage * 0.05);
  return { root, body, head, armL, armR, legL, legR, eyes: look, gear, drift, aura };
}
