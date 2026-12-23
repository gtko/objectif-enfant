/** Les oiseaux à l'écran : un petit corps rond et deux ailes, dessinés tous ensemble. */
import { BufferAttribute, type BufferGeometry, Color, ConeGeometry, DoubleSide, InstancedBufferAttribute, InstancedMesh, MeshStandardNodeMaterial, Object3D, PlaneGeometry, SphereGeometry } from "three/webgpu";
import { attribute, positionGeometry, sin, time, vec3, vertexColor } from "three/tsl";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Bird } from "./birds";

/** Peint une pièce ; `wing` : côté de l'aile, 0 pour le corps. */
function paint(shape: BufferGeometry, tone: number, wing = 0): BufferGeometry {
  const made = shape.index ? shape.toNonIndexed() : shape, count = made.getAttribute("position").count, { r, g, b } = new Color(tone);
  made.setAttribute("color", new BufferAttribute(new Float32Array(Array.from({ length: count }, () => [r, g, b]).flat()), 3));
  made.setAttribute("wing", new BufferAttribute(new Float32Array(count).fill(wing), 1));
  return made;
}
/** Le bec est vers +z. */
function shapeOf(): BufferGeometry {
  const wing = (side: 1 | -1): BufferGeometry => {
    const w = new PlaneGeometry(0.3, 0.17, 3, 1).rotateX(-Math.PI / 2).translate(side * 0.19, 0.035, -0.01), p = w.getAttribute("position");
    // L'aile s'affine vers le bout.
    for (let i = 0; i < p.count; i++) { const out = (Math.abs(p.getX(i)) - 0.04) / 0.3; p.setZ(i, p.getZ(i) * (1 - out * 0.65) - out * 0.05); }
    w.computeVertexNormals();
    return paint(w, 0xdfe4ee, side);
  };
  return mergeGeometries([
    paint(new SphereGeometry(0.075, 12, 9).scale(0.95, 0.9, 1.5), 0xf6f4ee), paint(new SphereGeometry(0.055, 12, 9).translate(0, 0.075, 0.1), 0xffffff),
    paint(new ConeGeometry(0.017, 0.05, 8).rotateX(Math.PI / 2).translate(0, 0.07, 0.17), 0xf0a030), paint(new PlaneGeometry(0.09, 0.13).rotateX(-Math.PI / 2).translate(0, 0.01, -0.16), 0xc8d0e0),
    ...([1, -1] as const).map((s) => paint(new SphereGeometry(0.011, 6, 5).translate(s * 0.043, 0.09, 0.13), 0x20202a)), wing(1), wing(-1),
  ]);
}
export interface Wings { root: InstancedMesh; show(birds: readonly Bird[]): void }
export function castWings(count: number): Wings {
  const shape = shapeOf(), flying = new InstancedBufferAttribute(new Float32Array(count), 1), beat = new InstancedBufferAttribute(new Float32Array(Array.from({ length: count }, (_, i) => i * 1.9)), 1), m = new MeshStandardNodeMaterial({ roughness: 0.85, side: DoubleSide });
  shape.setAttribute("flying", flying);
  shape.setAttribute("beat", beat);
  const fly = attribute<"float">("flying", "float"), wing = attribute<"float">("wing", "float"), out = positionGeometry.x.abs().mul(wing.abs()), flap = sin(time.mul(15).add(attribute<"float">("beat", "float"))).mul(fly);
  // Par terre, l'aile est pliée contre le corps ; en vol, elle bat.
  m.positionNode = positionGeometry.add(vec3(positionGeometry.x.mul(wing.abs()).mul(fly.oneMinus()).mul(-0.78), out.mul(flap).mul(1.1).add(out.mul(fly.oneMinus()).mul(0.12)), 0));
  m.colorNode = vertexColor();
  const root = new InstancedMesh(shape, m, count), peg = new Object3D();
  root.frustumCulled = false;
  root.castShadow = true;
  peg.rotation.order = "YXZ";
  return {
    root,
    show: (birds) => {
      birds.forEach((b, i) => {
        peg.position.set(b.x, b.y + 0.07 * b.size, b.z);
        peg.rotation.set(b.peck * 0.9 - b.fly * 0.12, b.heading, 0);
        peg.scale.setScalar(Math.max(0.0001, b.size * 1.25));
        peg.updateMatrix();
        root.setMatrixAt(i, peg.matrix);
        flying.setX(i, b.fly);
      });
      root.instanceMatrix.needsUpdate = flying.needsUpdate = true;
    },
  };
}
