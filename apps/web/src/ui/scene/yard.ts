/** Chantier : un atelier par matière (pierre, tuile, bois, uni, lumière), assemblés ensuite en un seul groupe. */
import { Group, type Mesh, type MeshBasicMaterial, type MeshLambertMaterial, type BufferGeometry, ExtrudeGeometry, Shape } from "three";
import { Kit } from "./kit";
import { look, stoneTexture, tileTexture, woodTexture } from "./look";

export type Glow = Mesh<BufferGeometry, MeshBasicMaterial>;

let shared: Readonly<Record<"stone" | "tile" | "wood" | "plain", MeshLambertMaterial>> | null = null;
/** Matières communes à tous les bâtiments : les textures ne sont peintes qu'une fois. */
function matters() {
  shared ??= { stone: look({ map: stoneTexture() }), tile: look({ map: tileTexture() }), wood: look({ map: woodTexture() }), plain: look() };
  return shared;
}

export class Yard {
  readonly stone = new Kit(2.4);
  readonly tile = new Kit(2);
  readonly wood = new Kit(1.6);
  readonly plain = new Kit(2);
  readonly light = new Kit(2);

  build(): { group: Group; glow: Glow } {
    const m = matters(), glow = this.light.glow();
    const group = new Group().add(glow);
    for (const name of ["stone", "tile", "wood", "plain"] as const) if (this[name].filled) group.add(this[name].mesh(m[name]));
    return { group, glow };
  }
}

/** Toit à deux pentes, légèrement creusé, aux arêtes rondes ; la base est à y = 0. */
export function gable(width: number, height: number, depth: number): ExtrudeGeometry {
  const w = width / 2, shape = new Shape();
  shape.moveTo(-w, 0);
  shape.quadraticCurveTo(-w * 0.42, height * 0.42, 0, height);
  shape.quadraticCurveTo(w * 0.42, height * 0.42, w, 0);
  shape.lineTo(-w, 0);
  const geo = new ExtrudeGeometry(shape, { depth: depth - 0.2, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 2, curveSegments: 6 });
  geo.translate(0, 0, -depth / 2 + 0.1);
  const pos = geo.getAttribute("position"), uv = geo.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getZ(i) / 2, (pos.getY(i) * 1.25) / 2);
  geo.userData.ownUv = true;
  return geo;
}

/** Ouverture en arc (fenêtre, porte) ; la base est à y = 0. */
export function arch(width: number, height: number, depth: number): ExtrudeGeometry {
  const w = width / 2, shape = new Shape();
  shape.moveTo(-w, 0);
  shape.lineTo(-w, height - w);
  shape.absarc(0, height - w, w, Math.PI, 0, true);
  shape.lineTo(w, 0);
  shape.lineTo(-w, 0);
  const geo = new ExtrudeGeometry(shape, { depth, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2, curveSegments: 8 });
  geo.translate(0, 0, -depth / 2);
  return geo;
}
