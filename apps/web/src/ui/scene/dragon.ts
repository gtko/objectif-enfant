/** Le dragon : corps souple d'une seule pièce, ventre clair, grandes ailes nervurées. */
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Group, Mesh, Vector3 } from "three";
import { Kit, type Vec } from "./kit";
import { look } from "./look";

const BACK = new Color(0xff5a3c), BELLY = new Color(0xffd98a), HORN = 0xfff0cf, CREST = 0xffb52e, DARK = 0xd23a4a;

/** Épine du corps, de la queue au museau : position puis rayon. */
type Joint = readonly [number, number, number, number];
const SPINE: readonly Joint[] = [
  [0, 0.35, -5.2, 0.03], [0, 0.1, -4.2, 0.13], [0, -0.05, -3.1, 0.26], [0, 0, -1.9, 0.48], [0, 0, -0.6, 0.78], [0, 0.05, 0.6, 0.8], [0, 0.35, 1.5, 0.52],
  [0, 0.95, 2.2, 0.36], [0, 1.4, 2.8, 0.42], [0, 1.45, 3.35, 0.4], [0, 1.35, 3.95, 0.27], [0, 1.32, 4.2, 0.05],
];

/** Tube souple dont l'épaisseur varie le long de l'épine. */
export function sweep(spine: readonly Joint[] = SPINE, back = BACK, belly = BELLY, rings = 60): BufferGeometry {
  const curve = new CatmullRomCurve3(spine.map(([x, y, z]) => new Vector3(x, y, z))), sides = 16;
  const pos: number[] = [], col: number[] = [], index: number[] = [], p = new Vector3(), dir = new Vector3(), up = new Vector3(), side = new Vector3(), c = new Color();
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, k = t * (spine.length - 1), a = spine[Math.floor(k)], b = spine[Math.min(spine.length - 1, Math.floor(k) + 1)], f = k - Math.floor(k), e = f * f * (3 - 2 * f);
    const r = (a?.[3] ?? 0) * (1 - e) + (b?.[3] ?? 0) * e;
    curve.getPoint(t, p);
    curve.getTangent(t, dir);
    side.set(dir.z, 0, -dir.x).normalize();
    up.crossVectors(dir, side).normalize();
    for (let s = 0; s <= sides; s++) {
      const g = (s / sides) * Math.PI * 2, x = Math.sin(g), y = Math.cos(g);
      pos.push(p.x + (side.x * x + up.x * y) * r, p.y + (side.y * x + up.y * y) * r, p.z + (side.z * x + up.z * y) * r);
      c.copy(back).lerp(belly, Math.min(1, Math.max(0, (-0.1 - y) * 2.6))).multiplyScalar(0.82 + y * 0.2).toArray(col, col.length);
      if (i < rings && s < sides) { const n = i * (sides + 1) + s, m = n + sides + 1; index.push(n, n + 1, m, n + 1, m + 1, m); }
    }
  }
  return finish(pos, col, index);
}

function finish(pos: number[], col: number[], index: number[]): BufferGeometry {
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute("color", new BufferAttribute(new Float32Array(col), 3));
  geo.setAttribute("uv", new BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

/** Aile en éventail : quatre doigts, membrane creusée et bord festonné. */
function wing(side: 1 | -1): Group {
  const pos: number[] = [], col: number[] = [], index: number[] = [], across = 30, along = 8, c = new Color(), inner = new Color(0xffb04a), outer = new Color(0xe8415a);
  const reach = (u: number): number => (3.1 + Math.sin(u * 2.6) * 1.5) * (1 - 0.16 * Math.abs(Math.sin(u * Math.PI * 3)));
  const point = (u: number, v: number): Vec => {
    const a = 0.5 - u * 2.1, r = reach(u) * v;
    return [side * Math.cos(a) * r, Math.sin(v * 2.4) * 0.45 - Math.abs(Math.sin(u * Math.PI * 3)) * v * 0.22, 0.5 + Math.sin(a) * r];
  };
  for (let i = 0; i <= across; i++) for (let k = 0; k <= along; k++) {
    pos.push(...point(i / across, k / along));
    c.copy(inner).lerp(outer, k / along).toArray(col, col.length);
    if (i < across && k < along) { const n = i * (along + 1) + k, m = n + along + 1; index.push(n, m, n + 1, n + 1, m, m + 1); }
  }
  const skin = look({ edge: 0.5 });
  skin.emissive.setHex(0x5a1420);
  skin.side = DoubleSide;
  const group = new Group().add(new Mesh(finish(pos, col, index), skin)), bone = look({ edge: 0.5 }), tint = new Color(DARK);
  for (const u of [0, 1 / 3, 2 / 3, 1]) {
    const finger = [0, 0.25, 0.5, 0.75, 1.02].map((v): Joint => [...point(u, v), (u === 0 ? 0.2 : 0.13) * (1.05 - v * 0.85)]);
    group.add(new Mesh(sweep(finger, tint, tint, 14), bone));
  }
  return group;
}

function features(): Kit {
  const kit = new Kit();
  for (const s of [1, -1]) {
    kit.ball(0.23, 0xffffff, { at: [s * 0.23, 1.6, 3.4], size: [0.75, 1, 1] }).ball(0.16, 0x2a1836, { at: [s * 0.3, 1.59, 3.49], size: [0.7, 1, 0.9] }).ball(0.05, 0xffffff, { at: [s * 0.4, 1.67, 3.56] })
      .ball(0.26, 0xff5a3c, { at: [s * 0.22, 1.72, 3.34], size: [0.85, 0.7, 1.05], turn: [0.35, 0, -s * 0.3] })
      .cone([0.14, 0.95], HORN, { at: [s * 0.24, 2.02, 2.72], turn: [-0.95, 0, -s * 0.25] }).cone([0.16, 0.6], CREST, { at: [s * 0.45, 1.5, 2.75], turn: [-1.3, 0, -s * 0.8] })
      .ball(0.05, 0x7a1f2a, { at: [s * 0.12, 1.5, 4.05] });
    for (const z of [-0.9, 0.7]) {
      kit.ball(0.42, 0xff5a3c, { at: [s * 0.55, -0.35, z], size: [0.7, 1.1, 0.95] }).ball(0.26, 0xf24a34, { at: [s * 0.6, -0.78, z - 0.2], size: [0.8, 1.2, 0.9] }).ball(0.24, 0xf24a34, { at: [s * 0.6, -1.05, z - 0.12], size: [0.95, 0.6, 1.35] });
      for (const d of [-0.12, 0, 0.12]) kit.ball(0.07, HORN, { at: [s * 0.6 + d, -1.08, z + 0.2], size: [0.8, 0.8, 1.4] }, 8);
    }
  }
  for (let i = 0; i < 12; i++) {
    const t = i / 11, z = 2.3 - t * 6.6, mid = Math.abs(z) < 1.4 ? 0.8 : 0.55;
    kit.cone([0.17 * (1 - t * 0.4), 0.5 * (1 - t * 0.45)], CREST, { at: [0, z > 1.4 ? 0.65 + (z - 1.4) * 0.9 : mid * (1 - t * 0.75) + 0.2, z], turn: [-0.5, 0, 0], size: [0.5, 1, 1.2] }, 10);
  }
  return kit.cone([0.36, 0.8], CREST, { at: [0, 0.42, -5.4], turn: [-Math.PI / 2 - 0.25, 0, 0], size: [1, 1, 0.3] });
}

/** Tourne autour du château, bat des ailes puis plane. */
export function dragon(): { object: Group; update: (t: number) => void } {
  const scales = look({ edge: 0.55 });
  scales.emissive.setHex(0x4a1408);
  const body = new Mesh(sweep(), scales);
  const left = wing(1), right = wing(-1), object = new Group().add(body, features().mesh(look()), left, right);
  object.scale.setScalar(1.15);
  left.position.set(0.4, 0.45, 0);
  right.position.set(-0.4, 0.45, 0);
  object.traverse((o) => { o.castShadow = false; });
  const update = (t: number): void => {
    const a = t * 0.22;
    object.position.set(3 + Math.cos(a) * 19, 20 + Math.sin(t * 0.4) * 1.6, -27 + Math.sin(a) * 15);
    object.rotation.set(Math.sin(t * 2.6) * 0.05, -a, 0.28, "YXZ");
    const flap = Math.sin(t * 4.6) * (0.35 + 0.3 * Math.sin(t * 0.55));
    left.rotation.z = 0.15 + flap;
    right.rotation.z = -0.15 - flap;
  };
  update(0);
  return { object, update };
}
