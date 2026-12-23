/** Végétation à l'écran : vrais modèles près du héros, images découpées au loin. Tout est repris quand il a marché quelques mètres. */
import { DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, type Material, Matrix4, Mesh, MeshBasicNodeMaterial, Object3D, PlaneGeometry, type Texture } from "three/webgpu";
import { attribute, cameraPosition, float, positionLocal, texture as sample, uniform, uv, vec2, vec3 } from "three/tsl";
import type { Spot } from "../ground";
import type { Matter } from "../matter";
import { BAND, farMask, focus } from "./mist";
import { CROPS, type Garden, type Plant, type Size } from "./sow";

/** Portée de chaque taille, en mètres. */
export interface Reach { tree: number; bush: number; grass: number; far: number }
export const REACH: Readonly<Record<"high" | "medium" | "low", Reach>> = {
  high: { tree: 42, bush: 85, grass: 34, far: 330 }, medium: { tree: 34, bush: 65, grass: 26, far: 280 }, low: { tree: 24, bush: 45, grass: 17, far: 220 },
};
/** Images des arbres lointains : rang dans l'atlas et côté du carré photographié, en mètres. */
const FAR: Readonly<Record<string, readonly [rank: number, side: number]>> = { P_CommonTree_1: [0, 7.16], P_CommonTree_3: [1, 9.37], P_CommonTree_5: [2, 6.9], P_Pine_4: [3, 10.2], P_Pine_5: [4, 8.66], "tree-twisted": [5, 16.19], "tree-dead": [6, 13.2], palm: [7, 7.14] };
const MOST: Readonly<Record<Size, number>> = { tree: 90, bush: 260, grass: 1500 };
const FAR_MOST = 2600;
/** Le décor est repris tous les cinq mètres : on plante un peu plus loin que ce qui se voit. */
const STEP = 5;

interface Bed { size: Size; meshes: { many: InstancedMesh; own: Matrix4 }[]; used: number }
type PartsOf = (model: string) => Mesh[];
/** Ajoute les modèles déjà arrivés qui n'ont pas encore leur place ; rend les nouveaux. */
function sowBeds(beds: Map<string, Bed>, parts: PartsOf, matter: Matter): InstancedMesh[] {
  const fresh: InstancedMesh[] = [];
  for (const { model, size } of Object.values(CROPS).flat()) {
    if (beds.has(model) || !parts(model).length) continue;
    const meshes = parts(model).map((part) => {
      const many = new InstancedMesh(part.geometry, matter((part.material as Material).name, { shade: true, fade: true }), MOST[size]);
      many.frustumCulled = false;
      many.castShadow = size !== "grass";
      many.receiveShadow = true;
      many.count = 0;
      return { many, own: part.matrixWorld.clone() };
    });
    beds.set(model, { size, meshes, used: 0 });
    fresh.push(...meshes.map((m) => m.many));
  }
  return fresh;
}
/** Un arbre lointain : un carré qui fait toujours face à la caméra. */
function backdrop(atlas: Texture): { mesh: Mesh; spots: InstancedBufferAttribute; ranks: InstancedBufferAttribute; shape: InstancedBufferGeometry; reach(near: number, far: number): void } {
  const flat = new PlaneGeometry(1, 1).translate(0, 0.5, 0), shape = new InstancedBufferGeometry(), spots = new InstancedBufferAttribute(new Float32Array(FAR_MOST * 4), 4), ranks = new InstancedBufferAttribute(new Float32Array(FAR_MOST), 1);
  shape.index = flat.index;
  shape.setAttribute("position", flat.getAttribute("position"));
  shape.setAttribute("uv", flat.getAttribute("uv"));
  shape.setAttribute("spot", spots);
  shape.setAttribute("rank", ranks);
  shape.instanceCount = 0;
  const m = new MeshBasicNodeMaterial({ side: DoubleSide, alphaTest: 0.42 }), spot = attribute("spot", "vec4") as unknown as { xyz: ReturnType<typeof vec3>; w: ReturnType<typeof float> }, rank = attribute("rank", "float") as unknown as ReturnType<typeof float>;
  const to = cameraPosition.xz.sub(spot.xyz.xz).normalize(), side = vec3(to.y, 0, to.x.negate());
  m.positionNode = spot.xyz.add(side.mul(positionLocal.x.mul(spot.w))).add(vec3(0, positionLocal.y.mul(spot.w), 0));
  // L'atlas n'est pas retourné au chargement : la ligne du haut est en v = 0.
  const cell = vec2(uv().x.add(rank.mod(4)).div(4), float(1).sub(uv().y).add(rank.div(4).floor()).div(2)), picture = sample(atlas, cell);
  m.colorNode = picture.rgb.pow(0.78).mul(1.75);
  m.opacityNode = picture.a;
  const close = uniform(42), wide = uniform(330);
  m.maskNode = farMask(spot.xyz.xz, close, wide);
  const mesh = new Mesh(shape, m);
  mesh.frustumCulled = false;
  return { mesh, spots, ranks, shape, reach: (near, far) => { close.value = near; wide.value = far; } };
}

export interface Flora { root: Group; /** De nouveaux modèles sont arrivés : les planter aussi. */ grow(): InstancedMesh[]; follow(at: Spot, reach: Reach): void }
export function buildFlora(garden: Garden, parts: PartsOf, dress: { matter: Matter; atlas: Texture }): Flora {
  const root = new Group(), beds = new Map<string, Bed>(), back = backdrop(dress.atlas), peg = new Object3D(), one = new Matrix4();
  let last: { at: Spot; reach: Reach } | null = null;
  const grow = (): InstancedMesh[] => { const fresh = sowBeds(beds, parts, dress.matter); if (fresh.length) root.add(...fresh); last = null; return fresh; };
  grow();
  root.add(back.mesh);
  const plant = (p: Plant): void => {
    const bed = beds.get(p.model);
    if (!bed || bed.used >= MOST[bed.size]) return;
    peg.position.set(p.x, p.y - 0.04, p.z);
    peg.rotation.y = p.turn;
    peg.scale.setScalar(p.scale);
    peg.updateMatrix();
    for (const { many, own } of bed.meshes) many.setMatrixAt(bed.used, one.multiplyMatrices(peg.matrix, own));
    bed.used++;
  };
  const scenery = (at: Spot, reach: Reach): void => {
    let n = 0;
    for (const p of garden.around(at, reach.far + STEP, "tree")) {
      const picture = FAR[p.model], far = Math.hypot(p.x - at.x, p.z - at.z);
      if (far < reach.tree + STEP) plant(p);
      if (!picture || n >= FAR_MOST || far < reach.tree - BAND - STEP) continue;
      back.spots.setXYZW(n, p.x, p.y - 0.1, p.z, picture[1] * p.scale);
      back.ranks.setX(n++, picture[0]);
    }
    back.shape.instanceCount = n;
    back.spots.needsUpdate = back.ranks.needsUpdate = true;
  };
  return {
    root, grow,
    follow: (at, reach) => {
      focus.value.set(at.x, at.z);
      if (last && last.reach === reach && Math.hypot(at.x - last.at.x, at.z - last.at.z) < STEP) return;
      if (last?.reach !== reach) { back.reach(reach.tree, reach.far); for (const bed of beds.values()) for (const { many } of bed.meshes) many.userData.reach = reach[bed.size]; }
      last = { at, reach };
      for (const bed of beds.values()) bed.used = 0;
      scenery(at, reach);
      for (const size of ["bush", "grass"] as const) for (const p of garden.around(at, reach[size] + STEP, size)) plant(p);
      for (const bed of beds.values()) for (const { many } of bed.meshes) { many.count = bed.used; many.instanceMatrix.needsUpdate = true; }
    },
  };
}
