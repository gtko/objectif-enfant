/** Les quatre héros en 3D : un même corps articulé, un costume par personnage, et un équipement qui grandit à chaque apparence. */
import type { Group, Object3D } from "three";
import type { HeroKind } from "@objectif-enfant/core";
import { arm, leg, magic, torso, type Outfit } from "./body";
import { COSTUMES } from "./costumes";
import { buildFace } from "./face";
import { gem, joint, ring, tone } from "./kit";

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
  readonly iris: string;
  readonly cloth: readonly string[];
  readonly trim: readonly string[];
  readonly metal: readonly string[];
  readonly glow: string;
}

const WARDROBES: Readonly<Record<HeroKind, Wardrobe>> = {
  ninja: {
    skin: "#f6b88c", hair: "#2b2350", iris: "#36c5ff", glow: "#4fe3ff",
    cloth: ["#5a6bb0", "#3a4fc0", "#3340b8", "#3b2fa0", "#2c2380"],
    trim: ["#f08a3c", "#ff4d3d", "#ff3d3d", "#ffb52e", "#ffc93c"],
    metal: ["#b57a45", "#cfdcf5", "#cfdcf5", "#dfe9ff", "#7fe6ff"],
  },
  knight: {
    skin: "#fcc49c", hair: "#b0602a", iris: "#3fa35c", glow: "#ffd95a",
    cloth: ["#b07a46", "#d1493f", "#2f74e0", "#2563dd", "#8f2450"],
    trim: ["#7b5230", "#e6a83c", "#ffb93c", "#ffc93c", "#fff0b0"],
    metal: ["#b57a45", "#b9c6dc", "#cbd8ee", "#dde8fb", "#ffc845"],
  },
  wizard: {
    skin: "#d89a6c", hair: "#f3eeff", iris: "#b45cff", glow: "#c77dff",
    cloth: ["#7f78d0", "#5b54d8", "#5a3fe0", "#6a2fd0", "#4a1fa8"],
    trim: ["#e0a050", "#f0b040", "#ffbf3c", "#ffc93c", "#ffe27a"],
    metal: ["#a06a40", "#a06a40", "#c4b2ff", "#ffc24a", "#ffd76a"],
  },
  fairy: {
    skin: "#ffcfae", hair: "#ff7a45", iris: "#1fc48a", glow: "#7dffb2",
    cloth: ["#7cc450", "#45c060", "#1fb981", "#1fa6b8", "#3a78e0"],
    trim: ["#e8b45a", "#ff8fc0", "#ff7fb8", "#ffc93c", "#ffe27a"],
    metal: ["#b57a45", "#e6a83c", "#ffbf3c", "#ffc93c", "#fff0b8"],
  },
};

function outfit(kind: HeroKind, stage: number): Outfit {
  const { cloth, trim, metal, ...rest } = WARDROBES[kind];
  const at = (list: readonly string[]) => list[Math.min(list.length, Math.max(1, stage)) - 1] as string;
  return { stage, armored: kind === "ninja" || kind === "knight", ...rest, cloth: at(cloth), trim: at(trim), metal: at(metal) };
}

function halo(o: Outfit): Object3D[] {
  if (o.stage < 5) return [];
  const shards = Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2;
    return gem(0.055, magic(o), { at: [Math.sin(a) * 0.95, 0.3 + (i % 3) * 0.4, Math.cos(a) * 0.95], size: [0.7, 1.7, 0.7] });
  });
  return [ring(0.72, 0.02, magic(o), { at: [0, 0.03, 0], turn: [Math.PI / 2, 0, 0] }), ...shards];
}

/** Construit un héros de 1 (débutant) à 5 (légende), debout, tourné vers la caméra. */
export function buildHero(kind: HeroKind, stage: number): HeroModel {
  const o = outfit(kind, stage);
  const costume = COSTUMES[kind](o);
  const face = buildFace({ skin: o.skin, iris: o.iris, brow: kind === "wizard" ? tone(o.hair, -0.25) : tone(o.hair, -0.06), mouth: kind !== "ninja", fierce: kind === "ninja" });
  const head = joint([0, 1.62, 0], ...face.parts, face.eyes, ...costume.head);
  const left = arm(-0.262, o, costume.left);
  const right = arm(0.262, o, costume.right);
  const drift = joint([0, 1.28, -0.16], ...costume.drift);
  const body = joint([0, 0, 0], ...torso(o), ...costume.extra, head, left.root, right.root, drift);
  const legL = leg(-0.112, o);
  const legR = leg(0.112, o);
  const aura = joint([0, 0, 0], ...halo(o));
  const root = joint([0, 0, 0], body, legL, legR, aura);
  root.scale.setScalar(0.84 + stage * 0.05);
  return { root, body, head, armL: left.root, armR: right.root, legL, legR, eyes: face.eyes, gear: [left.gear, right.gear], drift, aura };
}
