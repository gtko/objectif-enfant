/** La fresque du vieux temple : un mur gravé, presque effacé, qui se met à briller quand la lune l'éclaire. */
import { BoxGeometry, CircleGeometry, Color, Group, Mesh, MeshBasicMaterial, Shape, ShapeGeometry } from "three/webgpu";
import type { Matter } from "../matter";
import type { Land } from "./land";

/** Juste derrière le portique du temple, tourné comme lui. */
export const FRESCO = { x: 375.1, z: -97.1, turn: 0.7, wide: 6, high: 4.4 } as const;
const PALE = new Color(0.4, 0.34, 0.25), GLOW = new Color(3.4, 1.35, 0.1);

type Dot = readonly [x: number, y: number];
const outline = (dots: readonly Dot[]): Shape => { const s = new Shape(); dots.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
/** Une flamme : une goutte dont la pointe penche un peu. */
function blaze(): Shape {
  const s = new Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(0.4, 0, 0.32, 0.42, 0.06, 0.78);
  s.bezierCurveTo(0.04, 0.52, -0.4, 0, 0, 0);
  return s;
}
const CROWN: readonly Dot[] = [[-0.55, 0], [0.55, 0], [0.68, 0.62], [0.32, 0.3], [0, 0.78], [-0.32, 0.3], [-0.68, 0.62]];
/** Un danseur, bras levés. */
const DANCER: readonly Dot[] = [[-0.2, 0], [-0.07, 0], [0, 0.26], [0.07, 0], [0.2, 0], [0.1, 0.46], [0.32, 0.74], [0.25, 0.8], [0.06, 0.6], [-0.06, 0.6], [-0.25, 0.8], [-0.32, 0.74], [-0.1, 0.46]];

/** Le roi en haut, ses cinq Flammes au milieu, son peuple qui danse en bas. */
function drawings(ink: MeshBasicMaterial): Group {
  const root = new Group(), flame = new ShapeGeometry(blaze()), dancer = new ShapeGeometry(outline(DANCER)), head = new CircleGeometry(0.11, 14);
  const put = (shape: ShapeGeometry | CircleGeometry, x: number, y: number, scale = 1): void => { const m = new Mesh(shape, ink); m.position.set(x, y, 0); m.scale.setScalar(scale); root.add(m); };
  put(new ShapeGeometry(outline(CROWN)), 0, 2.75, 1.15);
  for (let i = -2; i <= 2; i++) put(flame, i * 0.95, 1.62 + 0.16 * (2 - Math.abs(i)), 1.05);
  for (let i = -3; i <= 3; i++) { put(dancer, i * 0.74, 0.5); put(head, i * 0.74, 1.24); }
  return root;
}
export interface Fresco { root: Group; /** La lune éclaire le mur, ou non. */ shine(lit: boolean): void; step(dt: number): void }
export function castFresco(land: Land, matter: Matter): Fresco {
  const root = new Group(), ink = new MeshBasicMaterial({ color: PALE.clone() }), wall = new Mesh(new BoxGeometry(FRESCO.wide, FRESCO.high + 1, 0.5), matter("MI_UnevenBrick")), signs = drawings(ink);
  let lit = false, glow = 0;
  wall.position.y = (FRESCO.high - 1) / 2;
  wall.castShadow = wall.receiveShadow = true;
  signs.position.set(0, 0.5, 0.27);
  root.add(wall, signs);
  root.position.set(FRESCO.x, land.height(FRESCO), FRESCO.z);
  root.rotation.y = FRESCO.turn;
  return {
    root,
    shine: (on) => { lit = on; },
    step: (dt) => { glow += (Number(lit) - glow) * Math.min(1, dt * 0.8); ink.color.lerpColors(PALE, GLOW, glow); },
  };
}
