/** Le décor : une clairière au crépuscule, un feu de camp, des arbres ronds, des ruines et des collines au loin. */
import { BackSide, BufferGeometry, CircleGeometry, Color, DirectionalLight, Float32BufferAttribute, Fog, HemisphereLight, Mesh, MeshBasicMaterial, PointLight, SphereGeometry, type Group, type Scene } from "three";
import { ball, box, clay, gem, joint, lock, paint, put, tone, turned, type Vec } from "./kit";
import { egg, limb, slab } from "./sculpt";

/** Ambiance de chaque monde : haut du ciel, horizon, sol, feuillage, cristaux. */
interface Mood { sky: string; glow: string; ground: string; tree: string; gem: string }
const MOODS: readonly Mood[] = [
  { sky: "#2b3fa8", glow: "#ff9e7a", ground: "#5fb04a", tree: "#2fa06a", gem: "#5fe8ff" }, { sky: "#1f5fc0", glow: "#a8f0ff", ground: "#8fd0e8", tree: "#3fa8c8", gem: "#b0f6ff" },
  { sky: "#7a2460", glow: "#ffa040", ground: "#c8704a", tree: "#d8503c", gem: "#ffd24a" }, { sky: "#3a1c90", glow: "#ff7ad0", ground: "#8a5cc8", tree: "#c050c8", gem: "#ff9af5" },
  { sky: "#1c2348", glow: "#d8505a", ground: "#5c6684", tree: "#46608c", gem: "#ff5a4a" },
];

export interface Camp { readonly root: Group; readonly flames: Group; readonly fire: PointLight }

/** Ombre douce au contact du sol, en plus des vraies ombres portées. */
export function shade(r: number): Mesh {
  return put(new Mesh(new CircleGeometry(r, 28), new MeshBasicMaterial({ color: "#0a0f2a", transparent: true, opacity: 0.22, depthWrite: false })), { at: [0, 0.012, 0], turn: [-Math.PI / 2, 0, 0] });
}

/** Voûte du ciel : un dégradé du bleu profond à l'horizon ardent, sans texture. */
function dome({ sky, glow }: Mood): Mesh {
  const geometry: BufferGeometry = new SphereGeometry(40, 24, 24);
  const spots = geometry.getAttribute("position");
  const [high, low] = [new Color(sky), new Color(glow)];
  const tones: number[] = [];
  for (let i = 0; i < spots.count; i++) {
    const c = low.clone().lerp(high, Math.min(1, Math.max(0, spots.getY(i) / 17)) ** 0.7);
    tones.push(c.r, c.g, c.b);
  }
  geometry.setAttribute("color", new Float32BufferAttribute(tones, 3));
  return new Mesh(geometry, new MeshBasicMaterial({ vertexColors: true, side: BackSide, fog: false, depthWrite: false, toneMapped: false }));
}

/** Arbre rond de dessin animé ; la même forme est réutilisée à plusieurs tailles. */
function grove(color: string): Group {
  const spots = [[-3.9, -3.2, 1.15], [-2.6, -5.4, 1.5], [3.4, -4.4, 1.3], [4.6, -2.8, 1], [0.9, -7.2, 1.5], [6.4, -5.4, 1.6], [-6.2, -5, 1.6], [-0.9, -8.4, 1.2]] as const;
  const trunk = clay("#8a5a3c", [limb([0, 0.05, 0], [0.04, 0.9, 0], 0.17, 0.11), limb([0, 0.04, 0], [0.26, -0.02, 0.1], 0.09, 0.05), limb([0, 0.04, 0], [-0.24, -0.02, 0.12], 0.09, 0.05)], { k: 0.1, cell: 0.045 });
  const crown = clay(color, [egg([0, 1.45, 0], [0.66, 0.52, 0.6]), egg([-0.42, 1.2, 0.14], [0.4, 0.33, 0.4]), egg([0.44, 1.24, 0.1], [0.42, 0.34, 0.4]), egg([0.08, 1.88, 0], [0.42, 0.36, 0.4]), egg([0.05, 1.2, 0.36], [0.36, 0.3, 0.3])], { k: 0.09, cell: 0.07 });
  return joint([0, 0, 0], ...spots.flatMap(([x, z, size], i) => [trunk, crown].map((part) => put(part.clone(), { at: [x, 0, z], size, turn: [0, i * 1.7, 0] }))));
}

function campfire(): { root: Group; flames: Group; fire: PointLight } {
  const tongue = (x: number, z: number, h: number) => (color: string, r: number, k: number) => lock([[x, 0.02, z], [x * 0.7 + 0.03, h * 0.45 * k, z], [x * 0.2 - 0.02, h * k, z]], r, paint(color, { glow: 0.9 }), 1);
  const flames = joint([0, 0.08, 0], ...[tongue(0, 0, 0.75), tongue(-0.13, 0.05, 0.5), tongue(0.13, 0.03, 0.55)].flatMap((t) => [t("#ff6a1f", 0.17, 1)]), tongue(0.01, 0.13, 0.5)("#ffd23c", 0.13, 1), tongue(0, 0.2, 0.3)("#fff3b0", 0.08, 1));
  const logs = [0, 1, 2].map((i) => clay("#8a5a3c", [limb([-0.3, 0.06, 0], [0.3, 0.08, 0], 0.06, 0.065)], { cell: 0.03 }, { turn: [0, (i / 3) * Math.PI, 0] }));
  const stones = Array.from({ length: 9 }, (_, i) => ball(0.1, i % 2 ? "#a9a4c0" : "#8f8aa8", { at: [Math.sin((i / 9) * Math.PI * 2) * 0.4, 0.045, Math.cos((i / 9) * Math.PI * 2) * 0.4], size: [1.15, 0.75, 1], turn: [0, i, 0] }));
  const fire = new PointLight("#ff9a4a", 9, 8, 1.7);
  fire.position.set(0, 0.9, 0.3);
  return { root: joint([-2.0, 0, -0.35], flames, ...logs, ...stones, fire), flames, fire };
}

/** Une colonne ancienne, cassée en biseau. */
const ruin = (x: number, z: number, h: number): Group => joint([x, 0, z],
  turned([[0.3, 0.14], [0.33, 0.2], [0.27, 0.27], [0.245, h * 0.6], [0.24, h]], "#c9c2dc"), box([0.78, 0.18, 0.78], "#b5aecb", { at: [0, 0.08, 0] }),
  clay("#d8d2ea", [slab([0, h, 0], [0.25, 0.08, 0.25], 0.07, [0.1, 0.4, 0.22])], { cell: 0.035 }));

function details(mood: Mood): Group {
  const tuft = ([x, z]: readonly [number, number]) => [-0.06, 0, 0.06].map((d) => lock([[x + d, 0, z], [x + d * 1.8, 0.12, z], [x + d * 3.2, 0.2, z + 0.03]], 0.035, tone(mood.ground, -0.02), 0.5));
  const crystal = ([x, z, s]: Vec) => [gem(0.2, paint(mood.gem, { glow: 0.35 }), { at: [x, 0.26 * s, z], size: [0.7 * s, 1.7 * s, 0.7 * s], turn: [0.1, 0.4, 0.15] }), gem(0.13, paint(mood.gem, { glow: 0.35 }), { at: [x + 0.2 * s, 0.13 * s, z + 0.05], size: [0.7 * s, 1.5 * s, 0.7 * s], turn: [0, 0.2, -0.35] })];
  const clouds = ([[-11, 9.5, 1.5], [6, 11, 1.9], [15, 7.5, 1.3], [-3, 13, 1.2]] as const).map(([x, y, s]) => {
    const cloud = clay(paint(tone(mood.glow, 0.12), { glow: 0.3 }), [egg([0, 0, 0], [1.3, 0.42, 0.5]), egg([-0.45, 0.3, 0], [0.6, 0.45, 0.45]), egg([0.4, 0.38, 0], [0.7, 0.55, 0.5])], { k: 0.25, cell: 0.16 }, { at: [x, y, -24], size: s });
    (cloud.material as ReturnType<typeof paint>).fog = false;
    return cloud;
  });
  return joint([0, 0, 0], ...([[-1, 0.7], [0.9, 0.9], [2.1, 0.3], [-2.9, 0.4], [0.3, -1.4], [-1.2, -1.6], [2.8, -0.9]] as const).flatMap(tuft), ...([[2.75, -1.4, 1.3], [-3.3, -1.7, 1]] as const).flatMap(crystal),
    ...clouds);
}

function lights(mood: Mood): [HemisphereLight, DirectionalLight, DirectionalLight] {
  const sun = new DirectionalLight("#ffe6c4", 3);
  sun.position.set(-2.6, 5, 4.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 4;
  Object.assign(sun.shadow.camera, { left: -4.5, right: 4.5, top: 4, bottom: -3.5, near: 0.5, far: 16 });
  const rim = new DirectionalLight(tone(mood.gem, 0.1), 1.9);
  rim.position.set(3, 3.2, -4);
  return [new HemisphereLight("#c4d8ff", tone(mood.ground, -0.05), 1.3), sun, rim];
}

export function buildPlace(scene: Scene, world: number): Camp {
  const mood = MOODS[world % MOODS.length] as Mood;
  scene.background = new Color(mood.sky);
  scene.fog = new Fog(mood.glow, 13, 48);
  const camp = campfire();
  const hills = Array.from({ length: 9 }, (_, i) => ball(1, tone(mood.tree, i % 2 ? 0.05 : -0.04), { at: [(i - 4) * 4.6, -0.6, -16 - (i % 3) * 3], size: [4.2 + (i % 3), 3 + ((i * 7) % 4), 3] }));
  const ground = turned([[17, -0.4], [17, -0.02], [16, 0], [0, 0]], tone(mood.ground, -0.17), { at: [0, 0, -4] });
  ground.castShadow = false;
  const sun = ball(1.5, paint("#fff3cf", { glow: 1 }), { at: [5.4, 7.4, -30] });
  (sun.material as ReturnType<typeof paint>).fog = false;
  const root = joint([0, 0, 0], dome(mood), ground, ...hills, grove(mood.tree), ruin(2.5, -2.9, 1.9), ruin(3.5, -2.5, 1), camp.root, details(mood), sun, ...lights(mood));
  scene.add(root);
  return { root, flames: camp.flames, fire: camp.fire };
}
