/** La sculpture : distances, fusions, creux, surface fermée et tournée vers l'extérieur ; puis les visages et les pièces d'équipement. */
import { describe, expect, it } from "vitest";
import { Mesh, Vector3, type BufferGeometry } from "three";
import { arm, leg, sword, torso, type Outfit } from "../src/ui/hero3d/body";
import { COSTUMES } from "../src/ui/hero3d/costumes";
import { buildFace, eyeBrush, smileBrush } from "../src/ui/hero3d/face";
import { limbs, lock, paint, tone } from "../src/ui/hero3d/kit";
import { blend, carve, dig, egg, limb, slab } from "../src/ui/hero3d/sculpt";

const OUTFIT: Outfit = { stage: 1, skin: "#f6b88c", hair: "#2b2350", iris: "#36c5ff", cloth: "#3a4fc0", trim: "#ff4d3d", metal: "#cfdcf5", glow: "#4fe3ff", armored: true };

/** Volume signé : positif seulement si la surface est fermée et tournée vers l'extérieur. */
function volume(geometry: BufferGeometry): number {
  const [spots, faces] = [geometry.getAttribute("position"), geometry.getIndex()];
  let sum = 0;
  const at = (i: number) => new Vector3().fromBufferAttribute(spots, faces?.getX(i) ?? i);
  for (let i = 0; i < (faces?.count ?? 0); i += 3) sum += at(i).dot(at(i + 1).cross(at(i + 2))) / 6;
  return sum;
}

describe("volumes", () => {
  it("mesurent la distance à leur surface", () => {
    expect(egg([1, 0, 0], [0.5, 0.5, 0.5]).field(2, 0, 0)).toBeCloseTo(0.5);
    expect(egg([0, 0, 0], [0.5, 0.2, 0.5]).field(0, 0, 0)).toBeCloseTo(-0.2);
    expect(limb([0, 0, 0], [0, 1, 0], 0.2, 0.1).field(0, 1.5, 0)).toBeCloseTo(0.4);
    expect(slab([0, 0, 0], [0.5, 0.2, 0.3], 0.05).field(0.9, 0, 0)).toBeCloseTo(0.4);
    expect(slab([0, 0, 0], [0.5, 0.1, 0.1], 0.02, [0, 0, Math.PI / 2]).field(0, 0.45, 0)).toBeLessThan(0);
  });
  it("se fondent, et se creusent", () => {
    const [a, b] = [egg([-0.2, 0, 0], [0.2, 0.2, 0.2]), egg([0.2, 0, 0], [0.2, 0.2, 0.2])];
    expect(blend([a, b], 0.2)(0, 0.03, 0)).toBeLessThan(blend([a, b], 0.001)(0, 0.03, 0));
    expect(blend([a, dig(egg([-0.2, 0, 0], [0.1, 0.1, 0.1]))], 0.01)(-0.2, 0, 0)).toBeGreaterThan(0);
  });
  it("donnent une surface fermée, du bon volume, éclairée du bon côté", () => {
    const ball = carve([egg([0.3, 0.1, 0], [0.3, 0.3, 0.3])], 0.05, 0.03);
    expect(volume(ball)).toBeCloseTo((4 / 3) * Math.PI * 0.027, 2);
    const [spots, normals] = [ball.getAttribute("position"), ball.getAttribute("normal")];
    for (let i = 0; i < spots.count; i += 7) {
      const out = new Vector3(spots.getX(i) - 0.3, spots.getY(i) - 0.1, spots.getZ(i));
      expect(out.length()).toBeCloseTo(0.3, 2);
      expect(out.normalize().dot(new Vector3().fromBufferAttribute(normals, i))).toBeGreaterThan(0.95);
    }
  });
});

/** Arêtes qui ne sont pas partagées par exactement deux triangles de sens opposé : un trou dans la surface. */
function holes(geometry: BufferGeometry): number {
  const [index, edges] = [geometry.getIndex(), new Map<string, number>()];
  for (let i = 0; i < (index?.count ?? 0); i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]] as const) {
    const [p, q] = [index?.getX(i + a) ?? 0, index?.getX(i + b) ?? 0];
    if (p >= geometry.getAttribute("position").count) return Infinity;
    edges.set(`${Math.min(p, q)}-${Math.max(p, q)}`, (edges.get(`${Math.min(p, q)}-${Math.max(p, q)}`) ?? 0) + (p < q ? 1 : -1));
  }
  return [...edges.values()].filter((n) => n !== 0).length;
}

describe("surfaces sans trou", () => {
  const shapes = {
    "grand et fin": [[egg([0, 0, 0], [0.27, 0.26, 0.26]), dig(egg([0, -0.09, 0.22], [0.22, 0.23, 0.24]))], 0.025, 0.0125],
    "membre effilé": [[limb([0, 0, 0], [0, -0.33, 0.015], 0.118, 0.1), limb([0, -0.33, 0.015], [0, -0.5, 0], 0.1, 0.075)], 0.06, 0.02],
    "galette": [[egg([0, 0, 0], [0.7, 0.14, 0.64]), slab([0.5, 0.1, 0], [0.3, 0.1, 0.2], 0.05, [0.2, 0.4, 0])], 0.18, 0.036],
  } as const;
  it.each(Object.entries(shapes))("%s", (_, [lumps, k, cell]) => {
    expect(holes(carve(lumps, k, cell))).toBe(0);
  });
  it("les vraies pièces : crâne, tunique, plastron", () => {
    const [skull] = buildFace({ skin: "#f6b88c", iris: "#36c5ff", brow: "#2b2350", fierce: false, mouth: false }).parts;
    const [tunic, , , , plate] = torso({ ...OUTFIT, stage: 3 }) as Mesh[];
    for (const part of [skull, tunic, plate]) expect(holes((part as Mesh).geometry)).toBe(0);
  });
});

describe("visages", () => {
  it("l'œil a un blanc, une pupille sombre, des cils, et rien autour", () => {
    const eye = eyeBrush("#36c5ff", 1);
    expect(eye(-0.06, 0.02)[0]).toBeLessThan(0.3);
    expect(eye(0.62, 0)[0]).toBeGreaterThan(0.7);
    expect(eye(0, 0.68)[3]).toBeCloseTo(1);
    expect(eye(0, 0.98)[3]).toBe(0);
    expect(eye(0, -0.95)[3]).toBe(0);
  });
  it("le sourire est ouvert au milieu et s'arrête aux joues", () => {
    expect(smileBrush(0, -0.2)[3]).toBeCloseTo(1);
    expect(smileBrush(0, 0.9)[3]).toBe(0);
  });
  it("un visage masqué n'a pas de bouche", () => {
    const look = { skin: "#f6b88c", iris: "#36c5ff", brow: "#2b2350", fierce: false };
    expect(buildFace({ ...look, mouth: true }).parts).toHaveLength(buildFace({ ...look, mouth: false }).parts.length + 1);
  });
});

describe("équipement", () => {
  it("l'armure grandit avec les apparences, sauf pour ceux qui n'en portent pas", () => {
    const late = { ...OUTFIT, stage: 4 };
    expect(torso(late).length).toBeGreaterThan(torso({ ...late, armored: false }).length);
    expect(arm(0.26, late, []).root.children.length).toBeGreaterThan(arm(0.26, OUTFIT, []).root.children.length);
    expect(leg(0.11, late).children[0]?.children.length).toBeGreaterThan(leg(0.11, OUTFIT).children[0]?.children.length ?? 0);
    expect(sword(OUTFIT, [0.5, 0.05], 0.1)).toHaveLength(1);
  });
  it("le ninja gagne un second sabre à la quatrième apparence", () => {
    expect(COSTUMES.ninja(OUTFIT).left).toHaveLength(0);
    expect(COSTUMES.ninja({ ...OUTFIT, stage: 4 }).left).toHaveLength(1);
  });
  it("les mèches et liserés sont de vrais volumes, les teintes s'éclaircissent", () => {
    const path = [[0, 0, 0], [0, 0.5, 0], [0.2, 1, 0]] as const;
    for (const mesh of [lock(path, 0.1, "#ffffff"), limbs("#ffffff", path, 0.02)]) {
      expect(mesh).toBeInstanceOf(Mesh);
      expect(mesh.geometry.getAttribute("position").count).toBeGreaterThan(50);
    }
    expect(paint(tone("#404040", 0.2)).color.r).toBeGreaterThan(paint("#404040").color.r);
  });
});
