import { BoxGeometry, type Color, Group, Mesh, MeshBasicMaterial, type Object3D, Texture } from "three/webgpu";
import { describe, expect, it } from "vitest";
import { castBestiary } from "../src/ui/street/bestiaire/cast";
import { type Arena, type Beast, spawnBoss, spawnHerd } from "../src/ui/street/bestiaire/rules";
import { BOSSES, bossOf, type SpeciesId } from "../src/ui/street/bestiaire/species";
import { matterOf } from "../src/ui/street/matter";

const arena: Arena = { x: 5, z: 5, r: 10, boxes: [], floor: () => 0 };
/** Un modèle comme dans bestiaire.glb : une racine, des articulations, une forme dans chacune. */
function model(name: string, ...parts: string[]): Group {
  const root = new Group();
  root.name = name;
  for (const part of parts) {
    const joint = new Group(), mesh = new Mesh(new BoxGeometry(), new MeshBasicMaterial({ name: part === "eye" ? "MI_Glow" : "MI_Beast" }));
    joint.name = `${name}-${part}`;
    joint.position.y = 0.5;
    mesh.name = `${joint.name}-m`;
    root.add(joint.add(mesh));
  }
  return root;
}
const models = new Group().add(model("boar", "body", "head", "leg-fl", "eye"), model("slime", "body", "head"), model("araignee", "body", "head"), model("scorpion", "body", "eye"), model("roi", "body", "head"), model("couronne", "body")) as Group;
const kinds = new Map<string, MeshBasicMaterial>();
const matter = (name: string) => { const known = kinds.get(name) ?? new MeshBasicMaterial({ name }); kinds.set(name, known); return known; };
const one = (id: SpeciesId, more: Partial<Beast> = {}): Beast => ({ ...(spawnHerd(arena, id, 1)[0] as Beast), ...more });
const meshOf = (root: Object3D, name: string): Mesh => root.getObjectByName(`${name}-m`) as Mesh;

describe("bêtes à l'écran", () => {
  it("se place, tourne, trotte, puis rapetisse et disparaît", () => {
    const actor = castBestiary("boar", models, matter), b = one("boar", { mode: "chase", heading: 1 });
    actor.show(b, 0.1);
    expect([actor.root.position.x, actor.root.position.z, actor.root.rotation.y]).toEqual([5, 5, 1]);
    expect(actor.root.getObjectByName("boar-leg-fl")?.rotation.x).not.toBe(0);
    actor.show({ ...b, mode: "aim", sore: 0.1 }, 0.1);
    expect(actor.root.visible).toBe(true);
    actor.show({ ...b, mode: "gone", t: 1 }, 0.1);
    expect(actor.root.visible).toBe(false);
  });
  it("deux bêtes de la même espèce bougent chacune de leur côté ; les yeux brillants ne font pas d'ombre", () => {
    const a = castBestiary("boar", models, matter), b = castBestiary("boar", models, matter);
    a.show(one("boar", { mode: "rush" }), 0.1);
    expect(b.root.getObjectByName("boar-head")?.rotation.x).toBeCloseTo(0);
    expect(meshOf(a.root, "boar-eye").castShadow).toBe(false);
    expect(meshOf(a.root, "boar-body").castShadow).toBe(true);
  });
  it("la boule est dessinée à sa place dans le monde, même si la bête est tournée et grande", () => {
    const queen = spawnBoss(arena, bossOf("reine-araignee") as (typeof BOSSES)[number]), actor = castBestiary("araignee", models, matter, queen.boss);
    actor.show({ ...queen, heading: 0.7, sore: 9, shot: { at: { x: 8, z: 3 }, heading: 0, t: 0.1 } }, 0);
    actor.root.updateMatrixWorld(true);
    const ball = actor.root.children[1] as Mesh, at = ball.position.clone().applyMatrix4(actor.root.matrixWorld);
    expect(ball.visible).toBe(true);
    expect([at.x, at.y, at.z].map((n) => +n.toFixed(3))).toEqual([8, 0.6, 3]);
    actor.show(queen, 0);
    expect(ball.visible).toBe(false);
  });
  it("un chef est plus grand, porte sa couronne ou sa teinte, ou a son propre modèle", () => {
    const king = castBestiary("slime", models, matter, "roi-gelees"), gold = castBestiary("scorpion", models, matter, "scorpion-dore"), twin = castBestiary("scorpion", models, matter, "scorpion-dore"), old = castBestiary("feufollet", models, matter, "roi-oublie");
    king.show(spawnBoss(arena, bossOf("roi-gelees") as (typeof BOSSES)[number]), 0);
    expect(king.root.scale.x).toBe(2.6);
    expect(king.root.getObjectByName("slime-head")?.getObjectByName("couronne")).toBeTruthy();
    const dyed = meshOf(gold.root, "scorpion-body").material as MeshBasicMaterial;
    expect((dyed.color as Color).g).toBeGreaterThan(1);
    expect(matter("MI_Beast").color.g).toBe(1);
    expect(meshOf(twin.root, "scorpion-body").material).toBe(dyed);
    expect(meshOf(gold.root, "scorpion-eye").material).toBe(matter("MI_Glow"));
    expect(old.root.getObjectByName("roi-head")).toBeTruthy();
  });
  it("un modèle absent ne casse rien", () => {
    const actor = castBestiary("golem", new Group(), matter);
    actor.show(one("golem"), 0.1);
    expect(actor.root.visible).toBe(true);
  });
  it("la matière qui brille existe dans la rue", () => {
    expect(matterOf(() => new Texture())("MI_Glow").name).toContain("MI_Glow");
  });
});
