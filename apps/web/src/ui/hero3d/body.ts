/** Le corps commun aux quatre héros, et leurs armes : sculptés une fois, habillés par chaque costume. */
import type { Group, Object3D } from "three";
import { box, clay, gem, joint, limbs, lock, paint, put, ring, tone, tube, turned, type Vec } from "./kit";
import { dig, egg, limb, slab } from "./sculpt";

/** Tenue portée à une apparence donnée. */
export interface Outfit { stage: number; skin: string; hair: string; iris: string; cloth: string; trim: string; metal: string; glow: string; /** Porte plastron et épaulières (ninja, chevalier). */ armored: boolean }

/** Bois à la première apparence, acier ensuite, lueur à la dernière. */
export const steel = (o: Outfit) => paint(o.metal, { metal: o.stage === 1 ? 0 : 1, glow: o.stage === 5 ? 0.12 : 0 });
export const gold = (o: Outfit) => paint(o.trim, { metal: o.stage === 1 ? 0 : 1 });
export const magic = (o: Outfit, glow = 0.9) => paint(o.glow, { glow });
const LEATHER = "#5b3a29";

export function leg(x: number, o: Outfit): Group {
  const boot = o.stage >= 3 ? steel(o) : paint(LEATHER);
  const parts: Object3D[] = [
    clay(tone(o.cloth, -0.05), [limb([0, 0, 0], [0, -0.33, 0.015], 0.118, 0.1), limb([0, -0.33, 0.015], [0, -0.5, 0], 0.1, 0.075)], { k: 0.06 }),
    clay(boot, [limb([0, -0.46, 0], [0, -0.66, -0.005], 0.092, 0.08), limb([0, -0.735, -0.02], [x * 0.12, -0.735, 0.13], 0.07, 0.078)], { k: 0.07 }),
    turned([[0.085, 0], [0.12, 0.012], [0.122, 0.05], [0.092, 0.066]], o.stage >= 3 ? gold(o) : tone(LEATHER, 0.1), { at: [0, -0.46, 0] }),
    clay(tone(LEATHER, -0.1), [slab([x * 0.06, -0.795, 0.055], [0.082, 0.02, 0.15], 0.018)], { cell: 0.016 }),
  ];
  if (o.stage >= 3) parts.push(clay(steel(o), [egg([0, -0.32, 0.075], [0.09, 0.1, 0.065])], { cell: 0.016 }));
  const stance = joint([0, 0, 0], ...parts);
  stance.rotation.set(0, Math.sign(x) * 0.16, Math.sign(x) * 0.07);
  return joint([x, 0.82, 0], stance);
}

/** Où la main tient son arme. */
const HAND: Vec = [0, -0.5, 0.01];

/** Poing fermé : la paume, quatre doigts repliés et le pouce. */
function fist(x: number, color: string): Object3D {
  const s = Math.sign(x);
  const fingers = [-0.036, -0.012, 0.012, 0.036].map((z) => limb([s * 0.04, -0.515, 0.012 + z], [-s * 0.012, -0.56, 0.012 + z], 0.021, 0.019));
  return clay(color, [egg([0, -0.49, 0.01], [0.054, 0.062, 0.058]), ...fingers, limb([-s * 0.035, -0.48, 0.045], [-s * 0.02, -0.525, 0.068], 0.02, 0.017)], { k: 0.018, cell: 0.0105 });
}

export function arm(x: number, o: Outfit, held: readonly Object3D[]): { root: Group; gear: Group } {
  const gear = joint(HAND, ...held);
  const parts: Object3D[] = [
    clay(o.cloth, [egg([0, -0.02, 0], [0.105, 0.115, 0.108]), limb([0, -0.02, 0], [0, -0.21, 0], 0.09, 0.076)]), clay(o.stage === 1 ? o.skin : tone(o.cloth, -0.08), [limb([0, -0.19, 0], [0, -0.43, 0.005], 0.064, 0.05)]),
    fist(x, o.stage === 1 ? o.skin : tone(LEATHER, -0.03)),
  ];
  if (o.stage >= 2) parts.push(turned([[0.055, 0], [0.068, 0.01], [0.082, 0.14], [0.09, 0.155], [0.072, 0.165]], o.stage >= 3 ? steel(o) : LEATHER, { at: [0, -0.42, 0] }), ring(0.071, 0.012, gold(o), { at: [0, -0.4, 0], turn: [Math.PI / 2, 0, 0] }));
  if (o.stage >= 3 && o.armored) parts.push(...pauldron(x, o));
  return { root: joint([x, 1.24, 0], ...parts, gear), gear };
}

/** Épaulière en écailles superposées ; des pointes dorées à partir de la quatrième apparence. */
function pauldron(x: number, o: Outfit): Object3D[] {
  const s = Math.sign(x);
  const r = 0.12 + o.stage * 0.008;
  const plate = (y: number, k: number) => clay(steel(o), [egg([s * 0.035, y, 0], [r * k, r * 0.72 * k, r * k], [0, 0, -s * 0.35]), dig(egg([s * 0.0, y - 0.09, 0], [r * k * 0.95, r * 0.7 * k, r * k * 0.95]))], { k: 0.02, cell: 0.015 });
  const parts: Object3D[] = [plate(-0.035, 0.95), plate(0.03, 1.08), ring(r * 0.98, 0.013, gold(o), { at: [s * 0.03, 0.02, 0], turn: [Math.PI / 2, s * 0.35, 0] })];
  if (o.stage >= 4) parts.push(lock([[s * 0.08, 0.09, 0], [s * 0.17, 0.16, 0], [s * 0.2, 0.29, -0.02]], 0.045, gold(o), 1));
  return parts;
}

const CHEST = [egg([0, 1.1, 0.012], [0.222, 0.19, 0.155]), egg([0, 0.92, 0], [0.165, 0.18, 0.128]), limb([-0.19, 1.225, -0.005], [0.19, 1.225, -0.005], 0.082)] as const;

/** Torse : tunique croisée, ceinture et boucle, plastron dès la troisième apparence. */
export function torso(o: Outfit): Object3D[] {
  const fold = (s: number) => limbs(o.trim, [[s * 0.16, 1.27, 0.07], [s * 0.09, 1.17, 0.146], [-s * 0.05, 0.99, 0.142]], 0.018);
  const parts: Object3D[] = [
    clay(o.cloth, [...CHEST, egg([0, 0.84, 0], [0.178, 0.12, 0.138])], { k: 0.09 }), clay(o.skin, [limb([0, 1.24, -0.01], [0, 1.46, 0.005], 0.078, 0.068)]),
    turned([[0.17, 0], [0.202, 0.008], [0.206, 0.05], [0.198, 0.088], [0.165, 0.094]], o.stage >= 2 ? LEATHER : o.trim, { at: [0, 0.83, 0], size: [1, 1, 0.8] }),
    clay(gold(o), [slab([0, 0.878, 0.168], [0.052, 0.046, 0.02], 0.018)], { k: 0.01, cell: 0.011 }),
  ];
  if (o.stage < 3) parts.push(fold(1), fold(-1));
  else if (o.armored) parts.push(...plastron(o));
  return parts;
}

function plastron(o: Outfit): Object3D[] {
  const chest = clay(steel(o), [egg([0, 1.09, 0.005], [0.238, 0.185, 0.17]), limb([0, 1.17, 0.13], [0, 0.98, 0.14], 0.05, 0.035), egg([0, 0.96, 0], [0.19, 0.11, 0.153]), dig(egg([0, 1.36, 0.02], [0.16, 0.15, 0.24]))], { k: 0.035, cell: 0.017 });
  const ribs = [1.0, 0.945].map((y) => limbs(gold(o), [[-0.17, y + 0.02, 0.075], [-0.09, y, 0.145], [0, y - 0.012, 0.168], [0.09, y, 0.145], [0.17, y + 0.02, 0.075]], 0.009));
  const collar = limbs(gold(o), [[-0.16, 1.24, 0.085], [-0.1, 1.2, 0.16], [0, 1.17, 0.18], [0.1, 1.2, 0.16], [0.16, 1.24, 0.085]], 0.015);
  return [chest, ...ribs, collar, ...(o.stage >= 4 ? [gem(0.055, magic(o), { at: [0, 1.105, 0.2], size: [1, 1.35, 0.6] }), ring(0.06, 0.012, gold(o), { at: [0, 1.105, 0.192], size: [1, 1.3, 1] })] : [])];
}

/** Arme tenue en garde : la pointe vers le haut et un peu vers l'extérieur. */
const GUARD: Vec = [-0.85, 0.35, 0];

/** Épée : [longueur, largeur]. Les lames brillent à la dernière apparence ; `curve` donne un sabre. */
export function sword(o: Outfit, [long, wide]: readonly [number, number], curve = 0): Object3D[] {
  const blade = o.stage === 5 ? magic(o, 0.75) : steel(o);
  const spine: Vec[] = [0, 0.33, 0.66, 1].map((t) => [0, curve * t * t, 0.12 + long * t]);
  const edge = curve > 0 ? [lockBlade(spine, wide, blade)] : [
    box([wide, 0.03, long * 0.8], blade, { at: [0, 0, 0.12 + long * 0.4] }), lockBlade([[0, 0, 0.1 + long * 0.78], [0, 0, 0.12 + long * 0.9], [0, 0, 0.12 + long]], wide, blade),
    box([wide * 0.24, 0.036, long * 0.7], tone(o.metal, -0.18), { at: [0, 0, 0.1 + long * 0.36] }),
  ];
  const guard = curve > 0 ? tube([0.062, 0.062, 0.022], gold(o), { at: [0, 0, 0.11], turn: [Math.PI / 2, 0, 0] }) : limbs(gold(o), [[-wide * 1.5, 0, 0.15], [-wide * 0.8, 0, 0.11], [wide * 0.8, 0, 0.11], [wide * 1.5, 0, 0.15]], 0.024);
  return [put(joint([0, 0, 0], tube([0.024, 0.024, 0.22], "#3a2433", { turn: [Math.PI / 2, 0, 0] }), clay(gold(o), [egg([0, 0, -0.12], [0.034, 0.034, 0.03])], { cell: 0.012 }), guard, ...edge), { turn: GUARD })];
}

/** Lame effilée : la largeur est dans le plan de la garde. */
function lockBlade(spine: readonly Vec[], wide: number, skin: ReturnType<typeof paint>): Object3D {
  const lumps = spine.slice(1).map((p, i) => limb(spine[i] as Vec, p, wide * 0.5 * (1 - (i / (spine.length - 1)) * 0.45), wide * 0.5 * (i === spine.length - 2 ? 0.12 : 1 - ((i + 1) / (spine.length - 1)) * 0.45)));
  return put(clay(skin, lumps, { k: 0.01, cell: 0.013 }), { size: [1, 0.55, 1] });
}

export function shield(o: Outfit): Object3D[] {
  const face = o.stage < 3 ? paint("#94623a") : paint(o.cloth);
  const dome: [number, number][] = [[0, 0.075], [0.1, 0.068], [0.2, 0.04], [0.265, 0], [0.24, -0.02], [0, -0.02]];
  const crest = clay(gold(o), [limb([0, 0.13, 0], [0, -0.14, 0], 0.03, 0.016), limb([-0.09, 0.04, 0], [0.09, 0.04, 0], 0.026)], { k: 0.03, cell: 0.013 }, { at: [0, 0.03, 0.185], size: [1.25, 1.25, 0.6] });
  return [put(joint([0, 0, 0], turned(dome.reverse() as [number, number][], face, { at: [0, 0.03, 0.12], turn: [Math.PI / 2, 0, 0] }), ring(0.262, 0.026, steel(o), { at: [0, 0.03, 0.12] }), crest,
    ...(o.stage >= 4 ? [gem(0.055, magic(o), { at: [0, 0.08, 0.215], size: [1, 1.3, 0.7] })] : [])), { size: 0.85 + o.stage * 0.06 })];
}

export function staff(o: Outfit): Object3D[] {
  const wood = o.stage >= 4 ? gold(o) : paint("#7a4f30");
  const r = 0.07 + o.stage * 0.012;
  const claw = (a: number) => lock([[Math.sin(a) * 0.03, 0.84, 0.04 + Math.cos(a) * 0.03], [Math.sin(a) * r * 1.9, 0.98, 0.04 + Math.cos(a) * r * 1.9], [Math.sin(a) * r * 0.9, 1.0 + r * 2.4, 0.04 + Math.cos(a) * r * 0.9]], 0.034, wood, 1);
  const claws = o.stage >= 2 ? [0, 1, 2].map((i) => claw((i / 3) * Math.PI * 2 + 0.5)) : [];
  return [put(joint([0, 0, 0], limbs(wood, [[0, -0.42, 0.03], [0.012, 0, 0.045], [-0.01, 0.45, 0.035], [0, 0.88, 0.04]], 0.028), clay(magic(o, 0.8), [egg([0, 1.0, 0.04], [r, r, r])], { cell: 0.016 }), ...claws), { turn: [0.05, 0, -0.2] })];
}

export function wand(o: Outfit): Object3D[] {
  const star = Array.from({ length: 5 }, (_, i) => {
    const a = (i / 5) * Math.PI * 2;
    return limb([0, 0, 0.55], [Math.sin(a) * 0.1, Math.cos(a) * 0.1, 0.55], 0.04, 0.012);
  });
  return [put(joint([0, 0, 0], limbs(gold(o), [[0, 0, -0.06], [0, 0.01, 0.2], [0, 0, 0.5]], 0.018), put(clay(magic(o, 0.7), star, { k: 0.03, cell: 0.012 }), { size: 0.85 + o.stage * 0.08, at: [0, 0, 0.02 - o.stage * 0.02] })), { turn: GUARD })];
}
