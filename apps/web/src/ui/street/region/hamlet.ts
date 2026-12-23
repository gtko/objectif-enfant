/** Les villes et les lieux remarquables à l'écran : pièces répétées, moulins qui tournent, Flammes et feux de camp. */
import { BoxGeometry, Group, InstancedMesh, type Material, Matrix4, Mesh, MeshBasicMaterial, Object3D } from "three/webgpu";
import { FIERY, fireParts } from "../fire";
import type { Box, Spot } from "../ground";
import type { Matter } from "../matter";
import { TOWNS } from "./atlas";
import { RAMPART } from "./footing";
import { castFresco } from "./fresco";
import type { Land } from "./land";
import { BRIDGE, CITY, everyPiece, type Piece, solidOf } from "./villages";

export type PartsOf = (model: string) => Mesh[];
/** Vitres opaques : de dehors, on ne doit pas voir la maison vide. */
const STAND_IN: Readonly<Record<string, string>> = { MI_WindowGlass: "MI_WindowPane" };
const TINTED = /RoundTiles|Plaster|Brick/;
/** Couleur propre à la ville : toits d'un côté, murs de l'autre. */
const tintOf = (kind: string, p: Piece): number | undefined => (!TINTED.test(kind) ? undefined : /Tiles/.test(kind) ? p.roof : p.wall);
const SPIN = "mill-sails", FIRE = "flame", FIRES: Readonly<Record<string, readonly [lift: number, scale: number]>> = { campfire: [0.1, 0.9] };

/** Une barque flotte ; le reste est posé par terre. */
const footOf = (land: Land, p: Piece): number => (p.model === SPIN ? land.height({ x: -196, z: 62 }) : p.model === "boat" ? Math.max(land.height(p), land.water(p)) : land.height(p));
function matrixOf(land: Land, p: Piece, peg: Object3D): Matrix4 {
  peg.position.set(p.x, footOf(land, p) + (p.lift ?? 0), p.z);
  peg.rotation.set(0, p.turn, 0);
  peg.scale.setScalar(p.scale);
  peg.updateMatrix();
  return peg.matrix.clone();
}
const NIGHT = new MeshBasicMaterial({ color: 0x1c140f });
/** L'intérieur sombre d'une maison : sans lui, on voit le pré à travers la porte vitrée. */
function castDark(b: Box, floor: number): Mesh {
  const dark = new Mesh(new BoxGeometry(b.hw * 2 - 1.1, 2.9, b.hd * 2 - 1.1), NIGHT);
  dark.position.set(b.x, floor + 1.6, b.z);
  dark.rotation.y = b.turn ?? 0;
  return dark;
}
/** Une ville : chaque modèle n'est dessiné qu'une fois, même posé dix fois. */
export function castHamlet(land: Land, pieces: readonly Piece[], parts: PartsOf, matter: Matter): { root: Group; spinners: Object3D[] } {
  const root = new Group(), peg = new Object3D(), kinds = new Map<string, Piece[]>(), spinners: Object3D[] = [];
  for (const p of pieces) { const key = `${p.model}|${p.roof ?? ""}`; kinds.set(key, [...(kinds.get(key) ?? []), p]); }
  const lay = (model: string, places: readonly Matrix4[], first: Piece): void => {
    for (const part of model === FIRE ? fireParts() : parts(model)) {
      const named = (part.material as Material).name, kind = STAND_IN[named] ?? named, tint = tintOf(kind, first), many = new InstancedMesh(part.geometry, matter(kind, tint === undefined ? { shade: true } : { shade: true, tint }), places.length);
      places.forEach((m, i) => many.setMatrixAt(i, m.clone().multiply(part.matrixWorld)));
      many.castShadow = !FIERY.has(kind);
      many.receiveShadow = true;
      many.computeBoundingSphere();
      root.add(many);
    }
  };
  for (const list of kinds.values()) {
    const first = list[0] as Piece;
    if (first.model === SPIN) {
      for (const p of list) { const hub = new Group(), wheel = new Group(); hub.applyMatrix4(matrixOf(land, p, peg)); for (const part of parts(SPIN)) { const m = new Mesh(part.geometry, matter("MI_Painted", { shade: true })); m.applyMatrix4(part.matrixWorld); m.castShadow = true; wheel.add(m); } spinners.push(wheel); root.add(hub.add(wheel)); }
      continue;
    }
    lay(first.model, list.map((p) => matrixOf(land, p, peg)), first);
    if (first.model.startsWith("house")) root.add(...list.flatMap((p) => solidOf(p).map((b) => castDark(b, land.height(p)))));
    const fire = FIRES[first.model];
    if (fire) lay(FIRE, list.map((p) => matrixOf(land, { ...p, lift: fire[0] * p.scale, scale: fire[1] * p.scale }, peg)), first);
  }
  return { root, spinners };
}

/** Le mur d'enceinte de Valdoré, crénelé, avec ses quatre tours. */
export function castRampart(parts: PartsOf, matter: Matter): Group {
  const root = new Group(), stone = matter("MI_UnevenBrick"), HIGH = 3.7;
  const slab = (x: number, y: number, z: number, size: readonly [number, number, number]): void => {
    const [w, h, d] = size, shape = new BoxGeometry(w, h, d), uv = shape.getAttribute("uv"), normal = shape.getAttribute("normal");
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ((Math.abs(normal.getX(i)) > 0.5 ? d : w) / 2.4), uv.getY(i) * ((Math.abs(normal.getY(i)) > 0.5 ? d : h) / 2.4));
    const block = new Mesh(shape, stone);
    block.position.set(x, y, z);
    block.castShadow = block.receiveShadow = true;
    root.add(block);
  };
  // La façade sud existe déjà dans le décor de la ville.
  for (const b of RAMPART.slice(0, 3)) {
    slab(b.x, HIGH / 2 - 0.3, b.z, [b.hw * 2, HIGH + 0.6, b.hd * 2]);
    const long = b.hw > b.hd, reach = (long ? b.hw : b.hd) - 2.4;
    for (let v = -reach; v <= reach; v += 2.1) slab(b.x + (long ? v : 0), HIGH + 0.3, b.z + (long ? 0 : v), long ? [1.1, 0.7, 0.9] : [0.9, 0.7, 1.1]);
  }
  const corners = [[-1, 0], [1, 0], [-1, 2], [1, 2]].map(([sx = 0, k = 0]) => ({ x: sx * 19.4, z: k ? 24.6 : -41.5 }));
  for (const c of corners) for (const part of parts("tower")) {
    const named = (part.material as Material).name, m = new Mesh(part.geometry, matter(STAND_IN[named] ?? named, { shade: true }));
    m.applyMatrix4(part.matrixWorld);
    m.position.add({ x: c.x, y: -1.4, z: c.z });
    m.castShadow = m.receiveShadow = true;
    root.add(m);
  }
  return root;
}

export interface Hamlets { root: Group; /** Les ailes des moulins tournent, ou sont bloquées. */ sails(turn: boolean): void; /** Le vieux pont est remonté, ou coulé. */ bridge(up: boolean): void; /** La ville du roi Aurèle est sortie du sable, ou enfouie. */ city(up: boolean): void; /** La fresque du temple brille, ou reste pâle. */ fresco(lit: boolean): void; follow(at: Spot, dt: number): void }
/** Le pont coulé : enfoncé, penché, un bout qui dépasse encore de l'eau. */
function castBridge(parts: PartsOf, matter: Matter): { root: Group; lift(up: boolean, dt: number): void } {
  const root = new Group();
  for (const part of parts("bridge")) { const m = new Mesh(part.geometry, matter("MI_Painted", { shade: true })); m.applyMatrix4(part.matrixWorld); m.castShadow = m.receiveShadow = true; root.add(m); }
  root.scale.setScalar(BRIDGE.scale);
  let high = 0;
  return {
    root,
    lift: (up, dt) => {
      high += Math.max(-dt * 0.3, Math.min(dt * 0.3, Number(up) - high));
      const down = 1 - high, shake = Math.sin(high * 60) * 0.012 * Math.sin(high * Math.PI);
      root.position.set(BRIDGE.x, BRIDGE.foot - down * 3.3, BRIDGE.z);
      root.rotation.set(down * 0.2, BRIDGE.turn, down * 0.34 + shake);
    },
  };
}
/** La ville enfouie : posée à sa place, puis descendue tout entière sous les dunes. */
const DEEP = 13;
function castCity(land: Land, parts: PartsOf, matter: Matter): { root: Group; lift(up: boolean, dt: number): void } {
  const { root } = castHamlet(land, CITY, parts, matter);
  let high = 0;
  return {
    root,
    lift: (up, dt) => {
      high += Math.max(-dt * 0.17, Math.min(dt * 0.17, Number(up) - high));
      const shake = Math.sin(high * 90) * 0.05 * Math.sin(high * Math.PI);
      root.position.set(shake, (high * high * (3 - 2 * high) - 1) * DEEP, shake);
      root.visible = high > 0;
    },
  };
}
/** Une ville lointaine n'est pas dessinée. */
const SEEN = 270;
export function buildHamlets(land: Land, parts: PartsOf, matter: Matter): Hamlets {
  const root = new Group(), towns = everyPiece(land).map((pieces) => castHamlet(land, pieces, parts, matter)), wheels = towns.flatMap((t) => t.spinners), span = castBridge(parts, matter), old = castCity(land, parts, matter), wall = castFresco(land, matter);
  let pull = 0.5, pace = 0.5, up = false, awake = false;
  root.add(...towns.map((t) => t.root), castRampart(parts, matter), wall.root, old.root, span.root);
  return {
    root,
    sails: (turn) => { pull = turn ? 0.5 : 0; },
    bridge: (raised) => { up = raised; },
    city: (risen) => { awake = risen; },
    fresco: wall.shine,
    follow: (at, dt) => {
      towns.forEach((t, i) => { const site = TOWNS[i]; t.root.visible = i === 0 || (site !== undefined && Math.hypot(site.at.x - at.x, site.at.z - at.z) < SEEN); });
      span.lift(up, dt);
      old.lift(awake, dt);
      wall.step(dt);
      pace += (pull - pace) * Math.min(1, dt * 2.5);
      for (const wheel of wheels) wheel.rotation.z += dt * pace;
    },
  };
}
