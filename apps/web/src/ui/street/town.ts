/** Assemble le décor : maisons et objets éclairés d'avance, plantes répétées, ombres portées des toits. */
import { Box3, BoxGeometry, BufferGeometry, type DirectionalLight, Float32BufferAttribute, Group, InstancedMesh, type Material, Matrix4, Mesh, MeshBasicNodeMaterial, type MeshStandardNodeMaterial, PlaneGeometry, Vector3 } from "three/webgpu";
import { lights } from "three/tsl";
import { type Assets, type Layout, meshesOf } from "./assets";
import { fireParts } from "./fire";
import { toWorld } from "./ground";
import type { Matter } from "./matter";
import { WALLS } from "./region/atlas";

/** Zone de Blender (nom du groupe) et image de lumière qui la concerne. */
const LIGHT: Readonly<Record<string, "near" | "far">> = { bakery: "near", pave: "near", z1: "far", z2: "far", z3: "far" };
const nameOf = (m: Mesh): string => (Array.isArray(m.material) ? m.material[0] : m.material)?.name ?? "";
const zoneOf = (m: Mesh): string => (LIGHT[m.name] ? m.name : (m.parent?.name ?? ""));

/** Le feu du four, à la place exacte des flammes posées dans Blender. */
function blaze(mesh: Mesh, matter: Matter): Group {
  const fire = new Group(), hold = new Box3().setFromObject(mesh), middle = hold.getCenter(new Vector3());
  fire.add(...fireParts().map((part) => new Mesh(part.geometry, matter(nameOf(part)))));
  fire.position.set(middle.x, hold.min.y - 0.03, middle.z);
  fire.scale.setScalar(0.62);
  return fire;
}
function buildStreet(assets: Assets, matter: Matter, sun: DirectionalLight): Group {
  const group = new Group(), onlySun = lights([sun]);
  for (const mesh of [...meshesOf(assets.street), ...meshesOf(assets.region).filter((m) => [m.name, m.parent?.name].includes("town-back"))]) {
    const light = LIGHT[zoneOf(mesh)], kind = nameOf(mesh), shiny = kind === "MI_WindowGlass" || kind === "MI_Water";
    const material = matter(kind, light && !shiny ? { light } : {}) as MeshStandardNodeMaterial;
    // Le ciel et les rebonds sont déjà dans l'image de lumière : seul le soleil s'y ajoute.
    if (light && !shiny) material.lightsNode = onlySun;
    if (kind === "MI_Grass") continue;
    if (kind === "MI_Fire") { group.add(blaze(mesh, matter)); continue; }
    const placed = new Mesh(mesh.geometry, material);
    placed.applyMatrix4(mesh.matrixWorld);
    placed.castShadow = !shiny;
    placed.receiveShadow = !shiny;
    group.add(placed);
  }
  return group;
}

/** Prisme de toit : largeur en x, faîtage le long de z. */
export function roofShape(w: number, d: number, h: number): BufferGeometry {
  const x = w / 2, z = d / 2, a = [-x, 0, z], b = [x, 0, z], c = [0, h, z], e = [-x, 0, -z], f = [x, 0, -z], g = [0, h, -z];
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute([a, b, c, f, e, g, b, f, g, b, g, c, e, a, c, e, c, g, a, e, f, a, f, b].flat(), 3));
  shape.computeVertexNormals();
  return shape;
}

/** Les faces jamais vues ont été retirées du décor : ces volumes invisibles gardent les ombres des toits et des murs. */
export function shadowBlocks({ houses, towers }: Layout): Group {
  const group = new Group(), unseen = new MeshBasicNodeMaterial({ colorWrite: false, depthWrite: false });
  const add = (shape: BufferGeometry, place: readonly number[], y: number): void => {
    const [x = 0, z = 0, turn = 0] = place, block = new Mesh(shape, unseen);
    block.position.set(x, y, z);
    block.rotation.y = (turn * Math.PI) / 180;
    block.castShadow = true;
    group.add(block);
  };
  for (const house of houses) {
    const [, , , w = 6, d = 6, floors = 1, gable = 1, opened = 0] = house, top = floors * 3, from = opened ? 3 : 0;
    add(new BoxGeometry(w - 0.5, top - from, d - 0.5), house, (top + from) / 2);
    const roof = gable ? roofShape(w + 1.1, d + 1, (w / 2) * 1.35) : roofShape(d + 1.1, w + 1, (d / 2) * 1.35).rotateY(Math.PI / 2);
    add(roof, house, top - 0.35);
  }
  for (const tower of towers) {
    const [, , , side = 4, height = 6] = tower;
    add(new BoxGeometry(side - 0.4, height + 3, side - 0.4), tower, (height + 3) / 2);
  }
  return group;
}

/** Fond du four, noir de suie et rougi par les braises : sans lui, on verrait dehors à travers la bouche. */
function hearth({ bakery: [x, z, degrees] }: Layout): Mesh {
  const turn = (degrees * Math.PI) / 180, at = toWorld({ x, z, turn }, { x: -2.41, z: -3.02 }), back = new Mesh(new PlaneGeometry(1.7, 1.95), new MeshBasicNodeMaterial({ color: 0x3a1206 }));
  back.position.set(at.x, 1.02, at.z);
  back.rotation.y = turn + 0.21;
  return back;
}

/** La planche du porte-manteau : dans le décor, elle est enfoncée dans le mur et n'y laisse qu'une trace noire. */
function plank({ bakery: [x, z, degrees] }: Layout, matter: Matter): Mesh {
  const turn = (degrees * Math.PI) / 180, at = toWorld({ x, z, turn }, { x: 0.1, z: -3.795 }), shape = new BoxGeometry(1.26, 0.2, 0.03), uv = shape.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), uv.getY(i) * 0.12);
  const board = new Mesh(shape, matter("MI_WoodTrim"));
  board.position.set(at.x, 1.75, at.z);
  board.rotation.y = turn;
  board.receiveShadow = true;
  return board;
}

/** Hors des murs, c'est la région qui plante ses propres arbres. */
const inTown = ({ elements: e }: Matrix4): boolean => Math.abs(e[12] ?? 0) < WALLS.x - 2 && (e[14] ?? 0) > WALLS.north + 2 && (e[14] ?? 0) < WALLS.south;

function buildPlants(assets: Assets, matter: Matter): Group {
  const group = new Group(), models = new Map<string, Mesh[]>(), spots = new Map<string, Matrix4[]>();
  for (const mesh of meshesOf(assets.plants)) {
    const name = [mesh.name, mesh.parent?.name ?? ""].find((n) => n.startsWith("P_"))?.replace(/^P_/, "").replace(/_\d+$/, (end) => (mesh.name.startsWith("P_") && mesh.parent?.name.startsWith("P_") ? "" : end)) ?? "";
    models.set(name, [...(models.get(name) ?? []), mesh]);
  }
  for (const [name, matrix] of assets.layout.plants) {
    const place = new Matrix4().fromArray(matrix);
    if (inTown(place)) spots.set(name, [...(spots.get(name) ?? []), place]);
  }
  for (const [name, places] of spots) {
    for (const mesh of models.get(name) ?? []) {
      const many = new InstancedMesh(mesh.geometry, matter(nameOf(mesh)) as Material, places.length);
      places.forEach((m, i) => many.setMatrixAt(i, m.clone().multiply(mesh.matrixWorld)));
      many.receiveShadow = true;
      many.castShadow = true;
      many.computeBoundingSphere();
      group.add(many);
    }
  }
  return group;
}

export function buildTown(assets: Assets, matter: Matter, sun: DirectionalLight): Group {
  return new Group().add(buildStreet(assets, matter, sun), shadowBlocks(assets.layout), hearth(assets.layout), plank(assets.layout, matter), buildPlants(assets, matter));
}
