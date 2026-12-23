import { describe, expect, it } from "vitest";
import { heroPose, hitDelayMs, MONSTER_TIME, monsterPose, MOVE_TIME, moveOver, type HeroMove, type MonsterMove } from "../src/ui/hero3d/motion";

describe("mouvements", () => {
  it("chaque pose reste finie et le héros ne s'enfonce pas dans le sol", () => {
    for (const move of Object.keys(MOVE_TIME) as HeroMove[]) {
      for (let t = 0; t < 4; t += 0.1) {
        const pose = heroPose(move, t);
        expect(Object.values(pose).every(Number.isFinite), move).toBe(true);
        expect(pose.up).toBeGreaterThan(-0.05);
      }
    }
  });
  it("un coup avance puis revient à sa place", () => {
    expect(heroPose("attack", MOVE_TIME.attack / 2).forward).toBeCloseTo(0.85);
    expect(heroPose("attack", MOVE_TIME.attack).forward).toBeCloseTo(0);
    expect(hitDelayMs("attack")).toBeCloseTo(190);
  });
  it("dort les yeux fermés, et cligne parfois des yeux éveillé", () => {
    expect(heroPose("sleep", 1).eyes).toBeLessThan(0.1);
    expect(heroPose("idle", 1).eyes).toBe(1);
    expect(heroPose("idle", 3.65).eyes).toBe(0.1);
  });
  it("sait quand une action est finie", () => {
    expect(moveOver("idle", 100)).toBe(false);
    expect(moveOver("cheer", 1)).toBe(false);
    expect(moveOver("cheer", 1.5)).toBe(true);
  });
  it("le monstre battu disparaît, celui qui arrive grandit", () => {
    expect(monsterPose("fall", MONSTER_TIME.fall).size).toBeLessThan(0.01);
    expect(monsterPose("enter", MONSTER_TIME.enter).size).toBe(1);
    expect(monsterPose("hurt", MONSTER_TIME.hurt / 2).back).toBeCloseTo(0.3);
    for (const move of Object.keys(MONSTER_TIME) as MonsterMove[]) expect(monsterPose(move, 0.3).size).toBeGreaterThan(0);
  });
});
