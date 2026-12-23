/** Le décor : une clairière la nuit, un feu de camp, des sapins, des ruines et des montagnes au loin. */
import { AmbientLight, CircleGeometry, Color, DirectionalLight, Fog, Mesh, MeshBasicMaterial, PointLight, type Group, type Scene } from "three";
import { ball, box, cone, joint, paint, put, tube } from "./kit";

/** Ambiance de chaque monde : ciel, sol, feuillage. */
interface Mood { sky: string; ground: string; tree: string }
const MOODS: readonly Mood[] = [
  { sky: "#1c2450", ground: "#33553f", tree: "#24483f" }, { sky: "#173a5c", ground: "#4a6a7c", tree: "#3b6a78" }, { sky: "#3d1f33", ground: "#5f3a30", tree: "#4a2a2c" },
  { sky: "#2b1a4c", ground: "#463766", tree: "#3a2a5e" }, { sky: "#14182a", ground: "#363a4a", tree: "#262a3a" },
];

export interface Camp { readonly root: Group; readonly flames: Group; readonly fire: PointLight }

const pine = (at: readonly [number, number, number], size: number, color: string): Group =>
  put(joint(at, tube([0.09, 0.13, 0.5], "#4a3426", { at: [0, 0.25, 0] }), cone(0.62, 0.9, color, { at: [0, 0.85, 0] }), cone(0.48, 0.8, color, { at: [0, 1.35, 0] }), cone(0.32, 0.7, color, { at: [0, 1.85, 0] })), { at, size });

/** Ombre ronde sous un personnage : bien moins coûteuse que de vraies ombres sur une tablette. */
export function shade(r: number): Mesh {
  return put(new Mesh(new CircleGeometry(r, 20), new MeshBasicMaterial({ color: "#05060f", transparent: true, opacity: 0.38, depthWrite: false })), { at: [0, 0.012, 0], turn: [-Math.PI / 2, 0, 0] });
}

function campfire(): { root: Group; flames: Group; fire: PointLight } {
  const flames = joint([0, 0.1, 0], cone(0.2, 0.6, paint("#ff8a2e", { glow: 1.2 }), { at: [0, 0.3, 0] }), cone(0.12, 0.42, paint("#ffd45c", { glow: 1.4 }), { at: [0.03, 0.24, 0.1] }), cone(0.09, 0.3, paint("#ff6a2e", { glow: 1.2 }), { at: [-0.12, 0.18, 0.06] }));
  const logs = [0, 1, 2].map((i) => tube([0.05, 0.06, 0.62], "#5a3d28", { at: [0, 0.07, 0], turn: [Math.PI / 2, 0, (i / 3) * Math.PI] }));
  const stones = Array.from({ length: 8 }, (_, i) => ball(0.09, "#6d6a78", { at: [Math.sin((i / 8) * Math.PI * 2) * 0.36, 0.05, Math.cos((i / 8) * Math.PI * 2) * 0.36] }, 0));
  const fire = new PointLight("#ff9a4a", 14, 9, 1.7);
  fire.position.set(0, 0.9, 0.3);
  return { root: joint([-2.0, 0, -0.35], flames, ...logs, ...stones, fire), flames, fire };
}

export function buildPlace(scene: Scene, world: number): Camp {
  const mood = MOODS[world % MOODS.length] as Mood;
  scene.background = new Color(mood.sky);
  scene.fog = new Fog(mood.sky, 8, 26);
  const camp = campfire();
  const hills = Array.from({ length: 9 }, (_, i) => cone(3 + (i % 3), 4.5 + ((i * 7) % 4), mood.tree, { at: [(i - 4) * 4.2, 1, -15 - (i % 2) * 2], turn: [0, i, 0] }));
  const trees = ([[-4.2, -3.4, 1.25], [-2.9, -4.8, 1.5], [3.1, -4.2, 1.35], [4.4, -3, 1.1], [1.4, -6, 1.6], [-1.1, -6.6, 1.4], [5.8, -5, 1.7], [-6, -5, 1.6]] as const).map(([x, z, size]) => pine([x, 0, z], size, mood.tree));
  const ruin = (x: number, h: number) => joint([x, 0, -2.6], tube([0.26, 0.3, h], "#8a8798", { at: [0, h / 2, 0] }), box([0.7, 0.16, 0.7], "#9b98a8", { at: [0, 0.08, 0] }));
  const stars = Array.from({ length: 42 }, (_, i) => ball(0.035 + (i % 3) * 0.015, paint("#fff4d0", { glow: 1.4 }), { at: [((i * 37) % 41) - 20, 5 + ((i * 53) % 29) / 3, -19] }, 0));
  for (const star of stars) (star.material as ReturnType<typeof paint>).fog = false;
  const moonSkin = paint("#fff1c9", { glow: 0.9 });
  moonSkin.fog = false;
  const moonlight = new DirectionalLight("#b9ccff", 1.7);
  moonlight.position.set(3, 6, 4);
  const front = new DirectionalLight("#ffe2b8", 2.1);
  front.position.set(-2.5, 2.5, 5);
  const root = joint([0, 0, 0], tube([17, 17, 0.3], mood.ground, { at: [0, -0.15, -4] }), ...hills, ...trees, ruin(2.2, 1.9), ruin(3.2, 1.1), camp.root, ...stars, ball(0.95, moonSkin, { at: [4.8, 8.2, -18] }, 2), new AmbientLight("#8d95c9", 1.5), moonlight, front);
  scene.add(root);
  return { root, flames: camp.flames, fire: camp.fire };
}
