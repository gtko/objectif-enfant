import { Bone, BoxGeometry, type Color, Group, Mesh, MeshBasicMaterial, type Object3D, Skeleton, SkinnedMesh, Texture, Vector3 } from "three/webgpu";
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
/** Une patte à trois os, pliée au genou, sous le corps. */
function leg(beast: Group, name: string, x: number, z: number): Group {
  const body = beast.getObjectByName(`${beast.name}-body`) as Group, [hip, knee, foot] = ["", "2", "3"].map((n) => Object.assign(new Bone(), { name: `${beast.name}-leg-${name}${n}` })) as [Bone, Bone, Bone];
  hip.position.set(x, 0, z);
  knee.position.set(0, -0.2, 0.06);
  foot.position.set(0, -0.25, -0.06);
  body.add(hip.add(knee.add(foot)));
  return beast;
}
const models = new Group().add(leg(leg(model("boar", "body", "head", "eye"), "fl", 0.2, 0.3), "br", -0.2, -0.3), model("slime", "body", "head"), model("araignee", "body", "head"), model("scorpion", "body", "eye"), model("roi", "body", "head"), model("couronne", "body")) as Group;
const kinds = new Map<string, MeshBasicMaterial>();
const matter = (name: string) => { const known = kinds.get(name) ?? new MeshBasicMaterial({ name }); kinds.set(name, known); return known; };
const one = (id: SpeciesId, more: Partial<Beast> = {}): Beast => ({ ...(spawnHerd(arena, id, 1)[0] as Beast), ...more });
const meshOf = (root: Object3D, name: string): Mesh => root.getObjectByName(`${name}-m`) as Mesh;

describe("bêtes à l'écran", () => {
  it("se place, tourne, trotte, puis tombe et disparaît", () => {
    const actor = castBestiary("boar", models, matter), b = one("boar", { mode: "chase", heading: 1 });
    actor.show(b, 0.1);
    expect([actor.root.position.x, actor.root.position.z, actor.root.rotation.y]).toEqual([5, 5, 1]);
    actor.show({ ...b, at: { x: 5.2, z: 5.1 } }, 0.1);
    expect(actor.root.getObjectByName("boar-leg-fl")?.rotation.x).not.toBe(0);
    actor.show({ ...b, mode: "aim", sore: 0.1 }, 0.1);
    expect(actor.root.visible).toBe(true);
    actor.show({ ...b, mode: "gone", t: 0.6 }, 0.1);
    actor.show({ ...b, mode: "gone", t: 0.7 }, 0.1);
    expect(actor.root.children[0]?.rotation.z).not.toBe(0);
    actor.show({ ...b, mode: "gone", t: 1.9 }, 0.1);
    expect(actor.root.visible).toBe(false);
  });
  it("deux bêtes de la même espèce bougent chacune de leur côté ; les yeux brillants ne font pas d'ombre", () => {
    const a = castBestiary("boar", models, matter), b = castBestiary("boar", models, matter);
    a.show(one("boar", { mode: "rush" }), 0.1);
    expect(a.root.getObjectByName("boar-head")?.rotation.x).not.toBeCloseTo(0);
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
  it("les pieds restent au sol, même quand le corps se baisse", () => {
    const actor = castBestiary("boar", models, matter), foot = () => { actor.root.updateMatrixWorld(true); return (actor.root.getObjectByName("boar-leg-fl3") as Object3D).getWorldPosition(new Vector3()); }, b = one("boar", { mode: "aim", heading: 0 });
    actor.show({ ...b, t: 0 }, 0.02);
    const before = foot();
    for (const t of [0.85, 0.95, 1.1]) actor.show({ ...b, t }, 0.1);
    expect(actor.bob).toBeLessThan(0);
    expect(foot().distanceTo(before)).toBeLessThan(0.02);
  });
  it("les matières d'une bête partagent un seul squelette", () => {
    const beast = new Group(), bone = Object.assign(new Bone(), { name: "momie-body" }), skeleton = new Skeleton([bone]);
    beast.name = "momie";
    beast.add(bone);
    for (const name of ["MI_Beast", "MI_Gloss"]) { const skin = new SkinnedMesh(new BoxGeometry(), new MeshBasicMaterial({ name })); skin.name = "momie-m"; beast.add(skin); skin.bind(skeleton); }
    const actor = castBestiary("momie", new Group().add(beast) as Group, matter), skins: SkinnedMesh[] = [];
    actor.root.traverse((o) => { if ("isSkinnedMesh" in o) skins.push(o as SkinnedMesh); });
    expect(skins).toHaveLength(2);
    expect(skins[0]?.skeleton).toBe(skins[1]?.skeleton);
    expect(skins[0]?.skeleton).not.toBe(skeleton);
    expect(skins[0]?.boundingSphere?.radius).toBeGreaterThan(1);
  });
  it("de la poussière sous la charge et au coup du golem, des étoiles quand la bête est étourdie", () => {
    const effects = (actor: ReturnType<typeof castBestiary>): Object3D[] => (actor.root.children[2] as Object3D).children.filter((o) => o.visible), boar = castBestiary("boar", models, matter), golem = castBestiary("golem", models, matter), toad = castBestiary("crapaud", models, matter);
    const b = one("boar", { mode: "rush", t: 0.05 }), g = one("golem", { mode: "rush", t: 0.1 }), hop = one("crapaud", { mode: "rush", t: 0.5, y: 0.4 });
    boar.show(b, 0.02);
    expect(effects(boar)).toHaveLength(0);
    boar.show({ ...b, t: 0.2 }, 0.02);
    expect(effects(boar)).toHaveLength(1);
    boar.show({ ...b, mode: "daze", t: 1 }, 1);
    expect(effects(boar)).toHaveLength(1);
    boar.show({ ...b, mode: "chase", t: 0 }, 1);
    expect(effects(boar)).toHaveLength(0);
    golem.show(g, 0.02);
    golem.show({ ...g, t: 0.2 }, 0.02);
    expect(effects(golem)).toHaveLength(1);
    toad.show(hop, 0.02);
    toad.show({ ...hop, mode: "daze", t: 0, y: 0 }, 0.02);
    expect(effects(toad)).toHaveLength(1);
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
