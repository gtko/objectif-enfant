/** Le feu : flammes souples, braises et étincelles, dessinées par le calcul. Sert au four, aux feux de camp et aux grandes Flammes des villes. */
import { AdditiveBlending, type BufferGeometry, DoubleSide, Float32BufferAttribute, IcosahedronGeometry, type Material, Mesh, MeshBasicNodeMaterial, PlaneGeometry } from "three/webgpu";
import { attribute, color, float, fract, mix, mx_noise_float, normalView, positionGeometry, positionViewDirection, positionWorld, sin, smoothstep, time, uv, vec2, vec3 } from "three/tsl";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const TAU = Math.PI * 2, PLANES = 3, STONES = 9, SPARKS = 12;
/** Matières qui brillent sans jamais faire d'ombre. */
export const FIERY: ReadonlySet<string> = new Set(["MI_Flame", "MI_Ember", "MI_Spark"]);

/** Trois voiles croisés : la flamme a du volume de tous les côtés. */
function veils(): BufferGeometry {
  return mergeGeometries(Array.from({ length: PLANES }, (_, i) => new PlaneGeometry(0.95, 1.05).translate(0, 0.56, 0).rotateY((i * Math.PI) / PLANES)));
}
/** Des braises rondes, en tas. */
function coals(): BufferGeometry {
  return mergeGeometries(Array.from({ length: STONES }, (_, i) => { const far = i ? 0.13 + (i % 3) * 0.05 : 0, turn = (i / STONES) * TAU * 1.4; return new IcosahedronGeometry(0.07 + (i % 4) * 0.012, 2).scale(1.2, 0.7, 1).translate(Math.cos(turn) * far, 0.07 + (i ? 0 : 0.03), Math.sin(turn) * far); }));
}
/** Des étincelles qui montent ; chacune a son départ et son chemin. */
function sparks(): BufferGeometry {
  return mergeGeometries(Array.from({ length: SPARKS }, (_, i) => { const shape = new PlaneGeometry(0.022, 0.022).rotateY(i); shape.setAttribute("seed", new Float32BufferAttribute(Array.from({ length: 4 }, () => [(i * 0.618) % 1, (i * 0.377) % 1]).flat(), 2)); return shape; }));
}
let kept: Mesh[] | null = null;
/** Les trois pièces d'un feu, à poser comme n'importe quel modèle : large d'un mètre, posé à zéro. */
export function fireParts(): Mesh[] {
  return (kept ??= ([[veils(), "MI_Flame"], [coals(), "MI_Ember"], [sparks(), "MI_Spark"]] as const).map(([shape, name]) => { const kind = new MeshBasicNodeMaterial(); kind.name = name; return new Mesh(shape, kind); }));
}

/** Jaune clair au cœur, orange, puis rouge au bord ; la pointe se déchire et danse. */
export function flame(): Material {
  const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true }), side = uv().x.mul(2).sub(1), high = uv().y, place = positionWorld.x.add(positionWorld.z);
  const slow = mx_noise_float(vec3(side.mul(0.9), high.mul(1.6).sub(time.mul(1.5)), place.mul(0.7))), quick = mx_noise_float(vec3(side.mul(2.6), high.mul(3.2).sub(time.mul(2.7)), place)), bent = side.add(slow.mul(high).mul(0.75));
  const wide = float(1).sub(high).max(0).pow(0.75).mul(0.66).mul(smoothstep(-0.12, 0.16, high)).add(0.001), body = float(1).sub(bent.abs().div(wide)).add(quick.mul(high.mul(1.1).add(0.15))), facing = smoothstep(0.12, 0.6, normalView.dot(positionViewDirection).abs());
  const heat = body.sub(high.mul(0.35)), tone = mix(mix(color(0xe0280a), color(0xff7a14), smoothstep(0, 0.32, heat)), mix(color(0xffb52e), color(0xfff0a0), smoothstep(0.5, 0.95, heat)), smoothstep(0.22, 0.6, heat));
  m.colorNode = tone.mul(float(1.7).add(sin(time.mul(9).add(place)).mul(0.12)));
  m.opacityNode = smoothstep(0.02, 0.2, body).mul(smoothstep(1, 0.8, high)).mul(facing).mul(0.92);
  return m;
}
/** Braises : croûte sombre, veines rouges qui respirent. */
export function ember(): Material {
  const m = new MeshBasicNodeMaterial(), veins = mx_noise_float(positionGeometry.mul(14).add(vec3(0, time.mul(0.25), 0))), breath = sin(time.mul(1.7).add(positionGeometry.x.mul(20))).mul(0.15);
  m.colorNode = mix(color(0x2a0c08), color(0xff5a12).mul(1.9), smoothstep(-0.25, 0.4, veins.add(breath)));
  return m;
}
export function spark(): Material {
  const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true, blending: AdditiveBlending }), seed = attribute("seed", "vec2") as unknown as ReturnType<typeof vec2>, life = fract(time.mul(0.45).add(seed.x));
  const sway = vec3(sin(life.mul(9).add(seed.y.mul(TAU))).mul(0.12), life.mul(1.5).add(0.15), sin(life.mul(7).add(seed.x.mul(TAU))).mul(0.12)), from = vec3(seed.y.sub(0.5).mul(0.35), 0, seed.x.sub(0.5).mul(0.3));
  m.positionNode = positionGeometry.mul(float(1).sub(life)).add(from).add(sway);
  m.colorNode = color(0xffa030).mul(2);
  m.opacityNode = smoothstep(1, 0.5, life).mul(smoothstep(0, 0.1, life));
  return m;
}
