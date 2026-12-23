/** La serpe et la pioche en volume : des courbes qui s'affinent, sur un manche en bois. */
import { CatmullRomCurve3, Color, CylinderGeometry, Float32BufferAttribute, Group, Mesh, TubeGeometry, Vector3, type BufferGeometry } from "three/webgpu";
import type { Matter } from "../matter";
import { castProp } from "../props";
import type { ToolId } from "./tools";

type Dot = readonly [x: number, y: number, size: number];
const STEEL = 0xb9c4cf, WOOD = 0x8a5a30, BAND = 0x5b3a22;

function painted(shape: BufferGeometry, tint: number): BufferGeometry {
  const { r, g, b } = new Color(tint), many = shape.getAttribute("position").count;
  return shape.setAttribute("color", new Float32BufferAttribute(Array.from({ length: many }, () => [r, g, b]).flat(), 3));
}
/** Une lame : tube le long des points, aplati, dont l'épaisseur suit les tailles données. */
function blade(dots: readonly Dot[], flat: number): BufferGeometry {
  const curve = new CatmullRomCurve3(dots.map(([x, y]) => new Vector3(x, y, 0))), rings = 28, sides = 10, shape = new TubeGeometry(curve, rings, 1, sides), at = shape.getAttribute("position"), middle = new Vector3();
  for (let ring = 0; ring <= rings; ring++) {
    const k = (ring / rings) * (dots.length - 1), n = Math.min(dots.length - 2, Math.floor(k)), size = (dots[n]?.[2] ?? 0) + ((dots[n + 1]?.[2] ?? 0) - (dots[n]?.[2] ?? 0)) * (k - n);
    curve.getPointAt(ring / rings, middle);
    for (let side = 0; side <= sides; side++) {
      const i = ring * (sides + 1) + side;
      at.setXYZ(i, middle.x + (at.getX(i) - middle.x) * size, middle.y + (at.getY(i) - middle.y) * size, (at.getZ(i) - middle.z) * size * flat);
    }
  }
  shape.computeVertexNormals();
  return painted(shape, STEEL);
}
const stick = (long: number, thick: number, from: number, tint: number): BufferGeometry => painted(new CylinderGeometry(thick, thick * 1.15, long, 14).translate(0, from + long / 2, 0), tint);

/** Le manche passe dans la main, à zéro ; la lame est en haut. */
export function castTool(id: ToolId, props: Group, matter: Matter): Group {
  if (id === "hache") return castProp(props, "axe", matter);
  const [metal, wood] = [matter("MI_Steel"), matter("MI_Beast")], group = new Group(), add = (shape: BufferGeometry, wooden: boolean): void => { const mesh = new Mesh(shape, wooden ? wood : metal); mesh.castShadow = true; group.add(mesh); };
  if (id === "serpe") {
    add(stick(0.24, 0.021, -0.12, WOOD), true);
    add(stick(0.035, 0.027, 0.11, BAND), true);
    add(blade([[0, 0.13, 0.016], [0.02, 0.22, 0.026], [0.12, 0.34, 0.034], [0.26, 0.36, 0.03], [0.36, 0.27, 0.021], [0.37, 0.17, 0.004]], 0.3), false);
    return group;
  }
  add(stick(0.72, 0.022, -0.2, WOOD), true);
  add(stick(0.08, 0.036, 0.45, BAND), true);
  add(blade([[-0.3, 0.4, 0.004], [-0.17, 0.48, 0.024], [0, 0.5, 0.036], [0.17, 0.48, 0.024], [0.3, 0.4, 0.004]], 0.8), false);
  return group;
}
