/** Le camp en 3D : une petite île avec la tente, le feu et les arbres du jeu, et devant le héros ce qu'il est en train de faire. */
import { CylinderGeometry, Group, Mesh, MeshStandardNodeMaterial, PointLight } from "three/webgpu";
import { loadModels } from "../assets";
import { castBestiary } from "../bestiaire/cast";
import type { Beast } from "../bestiaire/rules";
import { fireParts } from "../fire";
import { castGear, type Gear } from "../gear";
import type { Matter } from "../matter";
import { castProp } from "../props";
import type { Save } from "../quest";
import { castAngler, castResource } from "../recolte/cast";
import type { Catch } from "../recolte/fishing";
import type { Growth } from "../recolte/gather";
import type { Job } from "../tale/camp";
import type { Kid } from "./body";
import type { Setting } from "./stand";

/** Ce que le héros a devant lui. `hit` : il vient d'agir ; `done` : c'est une trouvaille. */
interface Task { root: Group; step(dt: number): void; hit(done: boolean): void }
export interface Campsite extends Setting {
  /** Prépare le héros pour son travail : outil, arme, chapeau, compagnon. */
  equip(kid: Kid, save: Save): Promise<void>;
  /** Un coup de main de l'enfant. */
  help(done: boolean): void;
}
type Files = Record<"region" | "plants" | "props" | "beasts" | "recolte", Group>;
type Thing = readonly [file: keyof Files, model: string, x: number, z: number, turn: number, scale: number];
const THINGS: readonly Thing[] = [
  ["region", "tent", -1.55, -1.45, 0.75, 0.46], ["region", "campfire", -1.6, 0.75, 0, 0.62], ["region", "barrels", 1.75, -1.05, -0.5, 0.62], ["region", "hay", 0.35, -1.9, 0.3, 0.55],
  ["plants", "P_CommonTree_3", 1.05, -2.25, 0.4, 0.34], ["plants", "P_Pine_5", -0.6, -2.5, 1.2, 0.36], ["plants", "P_Pine_4", 2.35, -1.75, 2, 0.26],
  ["plants", "P_Bush_Common_Flowers", 2.5, -0.35, 0, 0.5], ["plants", "P_Flower_3_Group", 2.45, 0.95, 0, 0.32], ["plants", "P_Flower_4_Group", -2.35, -0.1, 1, 0.34], ["plants", "P_Clover_2", -0.9, 2.2, 0, 0.35],
  ["props", "g-Fern_1", -2.45, -1.75, 0.5, 0.6], ["props", "g-Rock_Medium_1", 2.05, 0.35, 0.4, 0.22], ["props", "g-Mushroom_Common", 0.75, -1.35, 0, 0.7], ["props", "g-Grass_Common_Tall", -2.2, 1.6, 0, 0.35], ["props", "g-Grass_Wispy_Tall", 1.7, -2.1, 0, 0.45],
];
const WIDE = 3.05, STANCE = { x: -0.25, z: 0.15, heading: 0.8 } as const, FIRE = { x: -1.6, z: 0.75 } as const;
/** Entre deux coups de main, il continue tout seul. */
const ALONE = 3.6;
const MOVES: Readonly<Record<Job, readonly [name: string, speed: number]>> = { recolte: ["Sword_Attack", 1.3], peche: ["Interact", 1.8], chasse: ["Sword_Attack", 1.7] };

/** Un disque d'herbe sur une motte de terre, au bord un peu irrégulier. */
function island(matter: Matter): Group {
  const root = new Group(), wavy = (shape: CylinderGeometry): CylinderGeometry => {
    const p = shape.getAttribute("position");
    for (let i = 0; i < p.count; i++) { const turn = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + Math.sin(turn * 5) * 0.025 + Math.sin(turn * 11 + 1) * 0.015; p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k); }
    shape.computeVertexNormals();
    return shape;
  };
  const top = new Mesh(wavy(new CylinderGeometry(WIDE, WIDE * 1.01, 0.16, 72)), matter("MI_Grass")), soil = new Mesh(wavy(new CylinderGeometry(WIDE * 0.985, WIDE * 0.5, 1.05, 72, 5)), new MeshStandardNodeMaterial({ color: 0x8a5a34, roughness: 1 }));
  top.position.y = -0.08;
  soil.position.y = -0.68;
  top.receiveShadow = soil.receiveShadow = true;
  return root.add(top, soil);
}
function gatherTask({ recolte }: Files, matter: Matter): Task {
  const root = new Group(), rows = ([[0, 0.95], [0.5, 1.15], [-0.48, 1.12], [0.05, 1.5]] as const).map(([x, z]) => { const plant = castResource("ble", recolte, matter); plant.root.position.set(x, 0, z); root.add(plant.root); return plant; });
  let growth: Growth = { hits: 0, neat: 0, rest: 0 };
  return {
    root,
    step: (dt) => { growth = { ...growth, rest: Math.max(0, growth.rest - dt) }; for (const plant of rows) plant.show(growth, dt); },
    hit: (done) => { growth = { hits: done ? 0 : growth.hits + 1, neat: 0, rest: done ? 4 : growth.rest }; },
  };
}
const FISH = ["gardon", "perche", "carpe", "truite", "brochet"] as const;
function fishTask({ recolte }: Files, matter: Matter): Task {
  const root = new Group(), pond = new Mesh(new CylinderGeometry(1.02, 1.02, 0.02, 48), matter("MI_Water")), line = castAngler(recolte, matter, 0);
  pond.position.set(0.2, 0.02, 1.95);
  root.add(pond, line.root);
  let c: Catch = { fish: FISH[0], stage: "wait", t: 0, until: 9, teases: 0, note: null, sum: null, done: 1.18, total: 1, tries: 0, errors: 0, quick: 0, cm: 38, stars: 1 }, n = 0;
  return {
    root,
    step: (dt) => {
      c = { ...c, t: c.t + dt };
      if ((c.stage === "bite" && c.t > 0.5) || (c.stage === "won" && c.t > 2)) c = { ...c, stage: "wait", t: 0 };
      line.show(c, dt);
    },
    hit: (done) => { if (done) n++; if (c.stage !== "won") c = { ...c, fish: FISH[n % FISH.length] ?? FISH[0], stage: done ? "won" : "bite", t: 0 }; },
  };
}
function huntTask(bestiary: Group, matter: Matter): Task {
  const root = new Group(), home = { x: 0, z: 1.2 }, actor = castBestiary("champignon", bestiary, matter);
  let b: Beast = { id: "champignon", at: home, home, y: 0, heading: Math.PI, hp: 1, mode: "roam", t: 0, sore: 9, seed: 3, shot: null };
  root.add(actor.root);
  return {
    root,
    step: (dt) => {
      b = { ...b, t: b.t + dt, sore: b.sore + dt };
      if (b.mode === "gone" && b.t > 3) b = { ...b, mode: "roam", t: 0 };
      actor.show(b, dt);
      actor.root.scale.multiplyScalar(0.8);
    },
    hit: (done) => { if (b.mode !== "gone") b = { ...b, sore: 0, ...(done ? { mode: "gone", t: 0 } : {}) }; },
  };
}
/** Le bois, les braises et une lueur qui tremble. */
function hearth(matter: Matter): { root: Group; step(dt: number): void } {
  const root = new Group(), glow = new PointLight(0xff8a3a, 3, 3.4);
  root.add(...fireParts().map((part) => new Mesh(part.geometry, matter((part.material as { name: string }).name))));
  root.scale.setScalar(0.54);
  root.position.set(FIRE.x, 0.07, FIRE.z);
  glow.position.y = 0.8;
  root.add(glow);
  let clock = 0;
  return { root, step: (dt) => { clock += dt; glow.intensity = 3 + Math.sin(clock * 11) * 0.35 + Math.sin(clock * 23) * 0.25; } };
}

export async function campsite(matter: Matter): Promise<Campsite> {
  const files: Files = await loadModels("region", "plants", "props", "beasts", "recolte"), root = new Group(), bench = new Group(), fire = hearth(matter), tasks = new Map<Job, Task>();
  let job: Job = "recolte", kid: Kid | null = null, gear: Gear | null = null, alone = 0;
  bench.position.set(STANCE.x, 0, STANCE.z);
  bench.rotation.y = STANCE.heading;
  root.add(island(matter), bench, fire.root);
  for (const [file, model, x, z, turn, scale] of THINGS) { const thing = castProp(files[file], model, matter); thing.position.set(x, 0, z); thing.rotation.y = turn; thing.scale.setScalar(scale); root.add(thing); }
  const make = async (want: Job): Promise<Task> => (want === "recolte" ? gatherTask(files, matter) : want === "peche" ? fishTask(files, matter) : huntTask((await loadModels("bestiaire")).bestiaire, matter));
  const act = (): void => { alone = 0; kid?.once(...MOVES[job]); };
  return {
    root, stance: STANCE,
    equip: async (who, save) => {
      if (who !== kid) { gear?.leave(); gear = castGear(root, who, { props: files.props, beasts: files.beasts, matter }); kid = who; }
      job = save.camp.job;
      gear?.sync({ ...save, step: "ask" }, job === "chasse", job === "recolte" ? "serpe" : null);
      const wanted = job, task = tasks.get(wanted) ?? (await make(wanted));
      tasks.set(wanted, task);
      if (wanted === job) bench.clear().add(task.root);
    },
    help: (done) => { act(); tasks.get(job)?.hit(done); },
    step: (dt) => {
      alone += dt;
      if (alone > ALONE) act();
      fire.step(dt);
      gear?.step({ x: STANCE.x, y: 0, z: STANCE.z }, dt);
      tasks.get(job)?.step(dt);
    },
  };
}
