/** Les lieux visités par les écrans : l'étal du marchand (boutique) et le cercle de pierres levées (histoire). */
import { Group } from "three";
import { Kit } from "./kit";
import { heightAt, MARKET_AT, STONES_AT } from "./terrain";

const WOOD = 0x7a5534, WOOD_DARK = 0x54391f, CREAM = 0xe9dcbd, RED = 0xa8322a, GOLD = 0xe0ab3e;

export interface Prop { group: Group; update: (t: number, lights: number) => void }

function stall(kit: Kit, glow: Kit): void {
  for (const x of [-2, 2]) for (const z of [-1.1, 1.1]) kit.box([0.16, z > 0 ? 2.6 : 3.2, 0.16], WOOD_DARK, { at: [x, z > 0 ? 1.3 : 1.6, z] });
  for (let i = 0; i < 8; i++) kit.box([0.6, 0.1, 3], i % 2 ? CREAM : RED, { at: [-2.1 + i * 0.6, 2.95, 0.1], turn: [0.25, 0, 0] });
  for (let i = 0; i < 8; i++) kit.cone([0.3, 0.42, 4], i % 2 ? CREAM : RED, { at: [-2.1 + i * 0.6, 2.36, 1.55], turn: [Math.PI, Math.PI / 4, 0] });
  kit.box([4, 1, 1], WOOD, { at: [0, 0.5, 0.9] }).box([4.3, 0.12, 1.25], WOOD_DARK, { at: [0, 1.05, 0.9] });
  const jars = [0x3c8f86, RED, GOLD, 0x5b4aa0, 0x5f8a3e];
  jars.forEach((c, i) => kit.tube([0.14, 0.2, 0.42, 6], c, { at: [-1.5 + i * 0.7, 1.32, 0.9] }));
  for (const x of [-2.3, 2.3]) {
    kit.tube([0.03, 0.03, 0.5, 4], WOOD_DARK, { at: [x, 2.2, 1.6] });
    glow.box([0.3, 0.4, 0.3], 0xffb545, { at: [x, 1.8, 1.6] });
  }
}

function wagon(kit: Kit): void {
  const x = 4.4, z = -0.6;
  kit.box([2.6, 0.7, 1.5], WOOD, { at: [x, 1, z] })
    .tube([1, 1, 2.7, 8], CREAM, { at: [x, 1.6, z], turn: [0, 0, Math.PI / 2], size: [1, 1, 0.8] })
    .box([1.6, 0.12, 0.12], WOOD_DARK, { at: [x - 2, 0.8, z], turn: [0, 0, 0.25] });
  for (const wx of [-0.8, 0.9]) for (const wz of [-0.85, 0.85]) kit.tube([0.55, 0.55, 0.14, 10], WOOD_DARK, { at: [x + wx, 0.55, z + wz], turn: [Math.PI / 2, 0, 0] });
}

function goods(kit: Kit): void {
  for (const [x, z] of [[-3.2, 0.4], [-3.7, 1.2], [-2.9, 1.5]] as const) {
    kit.tube([0.34, 0.34, 0.85, 8], WOOD, { at: [x, 0.42, z] }).tube([0.39, 0.39, 0.1, 8], 0x4a4a50, { at: [x, 0.62, z] });
  }
  kit.box([1.1, 0.6, 0.7], WOOD, { at: [2.6, 0.3, 2.4], turn: [0, -0.4, 0] })
    .tube([0.35, 0.35, 1.1, 6], WOOD_DARK, { at: [2.6, 0.72, 2.12], turn: [0.7, -0.4, Math.PI / 2] })
    .rock(0.36, GOLD, { at: [2.5, 0.68, 2.4], size: [1.2, 0.5, 0.8] });
}

export function market(): Prop {
  const kit = new Kit(), glow = new Kit();
  stall(kit, glow);
  wagon(kit);
  goods(kit);
  const lanterns = glow.glow();
  const group = new Group().add(kit.mesh(), lanterns);
  group.position.set(MARKET_AT.x, heightAt(MARKET_AT.x, MARKET_AT.z), MARKET_AT.z);
  group.rotation.y = 0.5;
  return { group, update: (t, lights) => lanterns.material.color.setScalar(0.45 + lights * (0.6 + Math.sin(t * 9) * 0.05)) };
}

export function stones(): Prop {
  const kit = new Kit(), glow = new Kit();
  const count = 9;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + 0.2, r = 4.3, x = Math.cos(a) * r, z = Math.sin(a) * r;
    const h = 2.7 + ((i * 7) % 4) * 0.45;
    kit.box([1.05, h, 0.6], i % 2 ? 0x8d8f8c : 0x7b7f80, { at: [x, h / 2 - 0.2, z], turn: [((i % 3) - 1) * 0.06, Math.PI / 2 - a, ((i % 4) - 1.5) * 0.05] });
    for (let k = 0; k < 3; k++) {
      glow.box([0.09, 0.42, 0.68], 0x7fe9ff, { at: [x, 0.8 + k * 0.62, z], turn: [0, Math.PI / 2 - a, k % 2 ? 0.7 : -0.5] });
    }
  }
  kit.tube([1.1, 1.3, 0.5, 8], 0x6d7071, { at: [0, 0.15, 0] }).box([1.4, 0.16, 1], 0xe9dcbd, { at: [0, 0.72, 0], turn: [0.35, 0.3, 0] }).box([1.6, 0.1, 1.15], 0x6b2d25, { at: [0, 0.63, 0], turn: [0.35, 0.3, 0] });
  const runes = glow.glow();
  const group = new Group().add(kit.mesh(), runes);
  group.position.set(STONES_AT.x, heightAt(STONES_AT.x, STONES_AT.z), STONES_AT.z);
  return { group, update: (t) => { runes.material.opacity = 0.62 + Math.sin(t * 1.4) * 0.3; } };
}
