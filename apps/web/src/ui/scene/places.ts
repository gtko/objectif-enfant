/** Les lieux visités par les écrans et le jeu : l'étal du marchand, le cercle de pierres levées et le camp du héros. */
import type { Group } from "three";
import { CAMP_AT, heightAt, MARKET_AT, STONES_AT } from "./terrain";
import { gable, Yard } from "./yard";

const WOOD = 0xc07a3e, WOOD_DARK = 0x8a5230, CREAM = 0xfff3dc, RED = 0xff4f4a, GOLD = 0xffc53a, IRON = 0x6a6680, LIT = 0xffc861;

export interface Prop { group: Group; update: (t: number, lights: number) => void }

function set({ group }: { group: Group }, at: { x: number; z: number }, turn = 0): Group {
  group.position.set(at.x, heightAt(at.x, at.z), at.z);
  group.rotation.y = turn;
  return group;
}

function stall(y: Yard): void {
  for (const x of [-2.1, 2.1]) for (const z of [-1.1, 1.2]) y.wood.tube([0.12, 0.15, z > 0 ? 2.7 : 3.4], WOOD_DARK, { at: [x, z > 0 ? 1.35 : 1.7, z] }, 9);
  // Auvent rayé bombé, avec ses festons.
  for (let i = 0; i < 8; i++) {
    const x = -2.28 + i * 0.65, color = i % 2 ? CREAM : RED;
    y.plain.box([0.66, 0.16, 1.7], color, { at: [x, 3.3, -0.55], turn: [0.16, 0, 0] }).box([0.66, 0.16, 1.7], color, { at: [x, 2.92, 0.98], turn: [0.36, 0, 0] })
      .ball(0.33, color, { at: [x, 2.6, 1.8], size: [1, 1.05, 0.3] });
  }
  y.wood.box([4.3, 1.1, 1.1], WOOD, { at: [0, 0.5, 1] }).box([4.7, 0.18, 1.45], WOOD_DARK, { at: [0, 1.13, 1] });
  const potions = [0x27d3c3, 0xff5fa2, GOLD, 0x8a5cff, 0x6fd63a];
  potions.forEach((c, i) => {
    const x = -1.6 + i * 0.8;
    y.plain.spin([[0, 0], [0.2, 0.02], [0.27, 0.2], [0.17, 0.4], [0.08, 0.48], [0.08, 0.6], [0.11, 0.63], [0, 0.64]], c, { at: [x, 1.22, 1.05] }, 14).tube([0.06, 0.07, 0.14], WOOD, { at: [x, 1.9, 1.05] }, 8);
  });
  y.plain.ball(0.42, GOLD, { at: [0, 3.95, 0.1], size: [1, 1, 0.35] }).ball(0.28, 0xffe07a, { at: [0, 3.95, 0.2], size: [1, 1, 0.35] });
  for (const x of [-2.5, 2.5]) {
    y.plain.tube([0.18, 0.18, 0.1], IRON, { at: [x, 2.18, 1.75] }).tube([0.02, 0.02, 0.5], IRON, { at: [x, 2.4, 1.75] }, 5);
    y.light.ball(0.24, LIT, { at: [x, 1.9, 1.75], size: [0.9, 1.15, 0.9] });
  }
}

function wagon(y: Yard): void {
  const x = 4.7, z = -0.7;
  y.wood.box([2.9, 0.8, 1.8], WOOD, { at: [x, 1.05, z] }).box([1.8, 0.16, 0.16], WOOD_DARK, { at: [x - 2.1, 0.8, z], turn: [0, 0, 0.25] });
  y.plain.tube([1.1, 1.1, 2.8], CREAM, { at: [x, 1.75, z], turn: [0, 0, Math.PI / 2], size: [1, 1, 0.88] }, 20);
  for (const dx of [-1, 0, 1]) y.plain.tube([1.15, 1.15, 0.14], 0xf0cf9a, { at: [x + dx, 1.75, z], turn: [0, 0, Math.PI / 2], size: [1, 1, 0.88] }, 20);
  for (const wx of [-0.9, 1]) for (const wz of [-1.02, 1.02]) {
    const at = [x + wx, 0.62, z + wz] as const, turn = [Math.PI / 2, 0, 0] as const;
    y.wood.tube([0.64, 0.64, 0.18], WOOD_DARK, { at, turn }, 18);
    y.plain.tube([0.46, 0.46, 0.22], 0xe0a05a, { at, turn }, 18).tube([0.15, 0.15, 0.34], GOLD, { at, turn }, 10);
  }
}

function goods(y: Yard): void {
  for (const [x, z, h] of [[-3.4, 0.4, 0], [-4, 1.3, 0], [-3, 1.6, 0], [-3.5, 1, 1]] as const) {
    y.wood.spin([[0, 0], [0.32, 0], [0.43, 0.45], [0.32, 0.9], [0, 0.9]], WOOD, { at: [x, h * 0.9, z] }, 14);
    for (const ring of [0.2, 0.7]) y.plain.tube([0.41, 0.41, 0.09], IRON, { at: [x, h * 0.9 + ring, z] }, 14);
  }
  y.wood.box([1.3, 0.7, 0.85], WOOD, { at: [2.8, 0.35, 2.7], turn: [0, -0.4, 0] }).box([1.35, 0.28, 0.9], WOOD_DARK, { at: [2.66, 1.05, 2.32], turn: [-1.1, -0.4, 0] });
  for (let i = 0; i < 12; i++) y.plain.ball(0.14, i % 4 ? GOLD : 0x49e0ff, { at: [2.8 + Math.sin(i * 2.4) * 0.4, 0.76 + (i % 3) * 0.05, 2.7 + Math.cos(i * 1.7) * 0.22], size: [1, 0.6, 1] });
}

export function market(): Prop {
  const yard = new Yard();
  stall(yard);
  wagon(yard);
  goods(yard);
  const built = yard.build();
  return { group: set(built, MARKET_AT, 0.5), update: (t, lights) => built.glow.material.color.setScalar(0.62 + lights * (0.5 + Math.sin(t * 9) * 0.05)) };
}

export function stones(): Prop {
  const y = new Yard(), count = 9;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + 0.2, r = 4.4, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 2.8 + ((i * 7) % 4) * 0.45, turn = Math.PI / 2 - a;
    y.plain.spin([[0.62, -0.4], [0.66, 0.4], [0.56, h * 0.7], [0.36, h * 0.95], [0, h]], i % 2 ? 0xa9a3c4 : 0x938db4, { at: [x, 0, z], turn: [((i % 3) - 1) * 0.07, turn, ((i % 4) - 1.5) * 0.06], size: [1.15, 1, 0.68] }, 12)
      .ball(0.5, 0x79c043, { at: [x, h * 0.96, z], size: [0.95, 0.3, 0.7] }).ball(0.55, 0x5fb03a, { at: [x + 0.3, 0, z], size: [1.2, 0.5, 1] });
    for (let k = 0; k < 3; k++) y.light.box([0.12, 0.44, 0.98 - k * 0.04], 0x5ff2ff, { at: [x, 0.85 + k * 0.62, z], turn: [0, turn, k % 2 ? 0.7 : -0.5] });
  }
  y.stone.spin([[1.7, -0.3], [1.6, 0.3], [1.35, 0.4], [1.25, 0.75], [0, 0.78]], 0xcfc6e6, {}, 22);
  y.plain.box([1.7, 0.16, 1.2], 0xc23b4a, { at: [0, 0.98, 0], turn: [0.35, 0.3, 0] });
  for (const [dx, tilt] of [[-0.38, 0.1], [0.38, -0.1]] as const) y.plain.box([0.76, 0.16, 1.05], CREAM, { at: [dx, 1.11, -dx * 0.3], turn: [0.35, 0.3, tilt] });
  const built = y.build();
  return { group: set(built, STONES_AT), update: (t) => { built.glow.material.opacity = 0.7 + Math.sin(t * 1.4) * 0.28; } };
}

/** Le camp du héros : tente rayée, feu de bois, mannequin d'entraînement. */
export function camp(): Prop {
  const y = new Yard();
  for (let i = 0; i < 5; i++) y.plain.add(gable(3.4, 2.7, 0.66), i % 2 ? CREAM : 0x2f8cff, { at: [2, 0, -2.6 + i * 0.6] });
  y.plain.add(gable(1.5, 1.9, 0.3), 0x24345e, { at: [2, 0, 0.15] });
  y.wood.tube([0.06, 0.08, 3.6], WOOD_DARK, { at: [2, 1.8, 0.1] }, 8);
  y.plain.ball(0.17, GOLD, { at: [2, 3.7, 0.1] });
  for (let i = 0; i < 8; i++) y.plain.rock(0.25, 0xb7b0c6, { at: [-1.2 + Math.cos(i * 0.785) * 0.8, 0.08, 1.2 + Math.sin(i * 0.785) * 0.8] }, i + 1);
  for (const a of [0, 1.05, 2.1]) y.wood.tube([0.1, 0.12, 1.2], WOOD_DARK, { at: [-1.2, 0.2, 1.2], turn: [Math.PI / 2 - 0.25, a, 0], }, 8);
  y.light.spin([[0, 0.1], [0.34, 0.25], [0.26, 0.6], [0, 1.25]], 0xff8a2a, { at: [-1.2, 0, 1.2] }, 12).spin([[0, 0.3], [0.2, 0.42], [0.14, 0.65], [0, 1]], 0xffe27a, { at: [-1.2, 0, 1.36] }, 10);
  // Mannequin de paille
  y.wood.tube([0.09, 0.11, 2], WOOD_DARK, { at: [-3.2, 0.9, -1.6] }, 8).tube([0.07, 0.07, 1.6], WOOD_DARK, { at: [-3.2, 1.45, -1.6], turn: [0, 0, Math.PI / 2] }, 8);
  y.plain.spin([[0, 0.8], [0.38, 0.9], [0.44, 1.35], [0.24, 1.75], [0, 1.8]], 0xf0c766, { at: [-3.2, 0, -1.6] }, 14).ball(0.32, 0xf7d98c, { at: [-3.2, 2.05, -1.6] })
    .ball(0.3, RED, { at: [-3.2, 1.35, -1.28], size: [1, 1, 0.3] }).ball(0.18, CREAM, { at: [-3.2, 1.35, -1.2], size: [1, 1, 0.3] });
  const built = y.build();
  return { group: set(built, CAMP_AT, -0.5), update: (t, lights) => built.glow.material.color.setScalar(0.85 + lights * 0.15 + Math.sin(t * 13) * 0.08) };
}
