/** Les toutes petites choses de l'air autour du héros : papillons, feuilles, lucioles, grains de sable, flocons. Tout bouge dans la carte graphique. */
import { AdditiveBlending, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial, PlaneGeometry } from "three/webgpu";
import { attribute, cameraPosition, color, cos, cross, float, floor, fract, min, mix, positionGeometry, sin, smoothstep, time, uniform, uv, vec2, vec3 } from "three/tsl";
import type { Biome } from "../region/atlas";
import { focus } from "../region/mist";

export type Mite = "papillon" | "feuille" | "luciole" | "sable" | "flocon";
/** `wide` : côté du carré qui suit le héros ; `drift` : vent ; `fall` : descente, en mètres par seconde. */
interface Spec { count: number; wide: number; tall: number; size: number; drift: readonly [number, number]; fall: number; tones: readonly [number, number]; glow?: boolean }
const SPECS: Readonly<Record<Mite, Spec>> = {
  papillon: { count: 34, wide: 34, tall: 1.5, size: 0.26, drift: [0.1, 0.05], fall: 0, tones: [0xffa526, 0x5aa8ff] },
  feuille: { count: 60, wide: 30, tall: 7, size: 0.13, drift: [0.5, 0.25], fall: 0.55, tones: [0xd8912e, 0x9fb83a] },
  luciole: { count: 70, wide: 34, tall: 2.6, size: 0.24, drift: [0.12, 0.1], fall: 0, tones: [0xffe070, 0xa8ff70], glow: true },
  sable: { count: 90, wide: 30, tall: 2.4, size: 0.05, drift: [3.4, 1.1], fall: 0.1, tones: [0xffe2a8, 0xe8b870] },
  flocon: { count: 170, wide: 26, tall: 8, size: 0.06, drift: [0.55, 0.3], fall: 0.9, tones: [0xffffff, 0xe6f0ff] },
};
/** Ce qui vole ici, à cette heure. */
export const miteOf = (biome: Biome, night: boolean): Mite => (night ? "luciole" : ({ prairie: "papillon", foret: "feuille", marais: "luciole", desert: "sable", montagne: "flocon" } as const)[biome]);

export interface Swarm { root: Mesh; /** `share` : de 0 (rien) à 1 (tous là) ; `floor` : hauteur du sol sous le héros. */ show(share: number, floor: number): void }
export function castSwarm(kind: Mite): Swarm {
  const { count, wide, tall, size, drift, fall, tones, glow } = SPECS[kind], flat = new PlaneGeometry(1, 1, 2, 1), shape = new InstancedBufferGeometry();
  shape.index = flat.index;
  for (const name of ["position", "uv"] as const) shape.setAttribute(name, flat.getAttribute(name));
  shape.setAttribute("seed", new InstancedBufferAttribute(new Float32Array(Array.from({ length: count * 4 }, (_, i) => (Math.floor(i / 4) * [0.7548, 0.5698, 0.8191, 0.4503][i % 4]! + 0.31 * (i % 4)) % 1)), 4));
  shape.instanceCount = count;
  const seed = attribute<"vec4">("seed", "vec4"), here = uniform(0), low = uniform(0), t = time, spin = seed.w.mul(6.283);
  // Un carré qui suit le héros : ce qui en sort d'un côté y rentre de l'autre, trop loin pour que cela se voie.
  const slid = seed.xy.mul(wide).add(vec2(drift[0], drift[1]).mul(t)), cell = fract(slid.sub(focus).div(wide)).mul(wide).sub(wide / 2), edge = smoothstep(wide / 2, wide / 2 - 4, cell.length()), dance = vec2(sin(t.mul(0.55).add(spin)), cos(t.mul(0.43).add(spin.mul(1.7)))).mul(fall ? 0.35 : 1.1);
  const high = fall ? fract(seed.z.sub(t.mul(fall / tall).mul(seed.w.mul(0.5).add(0.75)))).mul(tall) : seed.z.mul(tall).add(0.45).add(sin(t.mul(1.9).add(spin.mul(3))).mul(0.22)), middle = vec3(cell.x.add(focus.x).add(dance.x), high.add(low), cell.y.add(focus.y).add(dance.y)), scale = float(size).mul(seed.w.mul(0.5).add(0.75)).mul(edge).mul(smoothstep(1.2, 4, cameraPosition.sub(middle).length())).mul(smoothstep(seed.w.mul(0.9), seed.w.mul(0.9).add(0.1), here));
  const m = new MeshBasicNodeMaterial({ side: DoubleSide, transparent: Boolean(glow), depthWrite: !glow, ...(glow ? { blending: AdditiveBlending } : { alphaTest: 0.5 }) }), tone = mix(color(tones[0]), color(tones[1]), floor(seed.y.mul(2))), p = positionGeometry, far = uv().sub(0.5).length().mul(2);
  if (kind === "papillon") {
    const flap = sin(t.mul(16).add(spin.mul(5))).mul(0.95).add(0.25), turn = t.mul(0.5).add(spin.mul(2)), x = p.x.mul(cos(flap)), y = p.x.abs().mul(sin(flap)), z = p.y.mul(0.8);
    m.positionNode = middle.add(vec3(x.mul(cos(turn)).add(z.mul(sin(turn))), y, z.mul(cos(turn)).sub(x.mul(sin(turn)))).mul(scale));
    // Deux ailes de chaque côté : une grande en haut, une petite en bas.
    const out = uv().x.sub(0.5).abs().mul(2), upper = vec2(out.sub(0.52).div(0.5), uv().y.sub(0.69).div(0.31)).length(), lower = vec2(out.sub(0.36).div(0.34), uv().y.sub(0.27).div(0.27)).length(), wing = min(upper, lower);
    m.opacityNode = smoothstep(1, 0.9, wing);
    m.colorNode = mix(mix(tone.mul(1.5), tone, smoothstep(0.1, 0.7, wing)), tone.mul(0.45), smoothstep(0.86, 0.97, wing));
  } else {
    const to = cameraPosition.sub(middle).normalize(), side = cross(vec3(0, 1, 0), to).normalize(), up = cross(to, side), roll = kind === "feuille" ? t.mul(1.3).add(spin.mul(3)) : float(0), a = p.x.mul(cos(roll)).sub(p.y.mul(sin(roll))), b = p.x.mul(sin(roll)).add(p.y.mul(cos(roll)));
    m.positionNode = middle.add(side.mul(kind === "sable" ? a.mul(3.2) : a).add(up.mul(kind === "feuille" ? b.mul(cos(roll.mul(0.7)).abs().mul(0.7).add(0.3)) : b)).mul(scale));
    const leaf = uv().x.sub(0.5).abs().mul(2).add(uv().y.sub(0.5).mul(2).pow(2));
    m.opacityNode = glow ? float(1).sub(far).clamp(0, 1).pow(2.2).mul(sin(t.mul(1.6).add(spin.mul(4))).mul(0.5).add(0.5)) : kind === "feuille" ? smoothstep(1, 0.9, leaf) : smoothstep(1, 0.8, far);
    m.colorNode = glow ? tone.mul(2.2) : tone;
    if (glow) m.alphaTest = 0.02;
  }
  const root = new Mesh(shape, m);
  root.frustumCulled = false;
  root.visible = false;
  return { root, show: (share, ground) => { here.value = share; low.value = ground; root.visible = share > 0.01; } };
}
