/** Charge la rue : géométrie compressée, textures, animations. Le décor est fabriqué dans Blender. */
import { type AnimationClip, FileLoader, Group, LoadingManager, type Mesh, NoColorSpace, RepeatWrapping, SRGBColorSpace, type Texture, TextureLoader } from "three/webgpu";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { readPack } from "../../data/pack";
import { fitMoves } from "./fit";

export interface Layout {
  /** Plantes : nom du modèle et matrice de placement (16 nombres). */
  plants: [string, number[]][];
  solids: number[][];
  bakery: [number, number, number];
  /** x, z, angle, largeur, profondeur, étages, pignon sur rue, porte ouverte. */
  houses: number[][];
  /** x, z, angle, côté, hauteur. */
  towers: number[][];
}
export const PEOPLE = ["hero", "baker", "seller", "walker", "smith"] as const;
export type Who = (typeof PEOPLE)[number];
export interface Assets {
  street: Group; plants: Group; /** Colis, armes, herbes. */ props: Group; /** Maisons serrées contre les murs, et la tour. */ back: Group; /** Maisons, objets et plantes de la région. Vide jusqu'à `rest`. */ region: Group; /** Petit compagnon et chapeaux. */ beasts: Group; /** Bêtes de l'île et chefs. Vide jusqu'à `rest`. */ bestiary: Group; /** Ressources, poissons, canne à pêche. Vide jusqu'à `rest`. */ harvest: Group; layout: Layout; people: Record<Who, Group>; /** Les mouvements, ajustés au corps de chacun. */ moves: Record<Who, AnimationClip[]>;
  /** Texture peinte, ou carte de relief si le nom finit par « -n ». */
  texture(name: string): Texture;
  /** Attend les images demandées, pour ne jamais montrer un décor noir. */
  settled(): Promise<unknown>;
  /** Va chercher le reste du royaume, pendant qu'on joue déjà en ville. */
  rest(): Promise<void>;
}

export const BASE = "/rue/";
export type Tick = (part: number) => void;

export async function loadAssets(onPart: Tick): Promise<Assets> {
  const manager = new LoadingManager(undefined, (_url, done, total) => onPart(done / total));
  const models = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder), images = new TextureLoader(manager), cache = new Map<string, Texture>(), waiting: Promise<void>[] = [];
  const model = async (name: string) => {
    const url = `${BASE}${name}.glb`;
    manager.itemStart(url);
    try { return await models.parseAsync(await readPack(url), BASE); } finally { manager.itemEnd(url); }
  };
  const layout = new FileLoader(manager).setResponseType("json").loadAsync(`${BASE}layout.json`) as unknown as Promise<Layout>;
  const [street, back, plants, moves, props, beasts, plan, ...people] = await Promise.all([model("street"), model("back"), model("plants"), model("moves"), model("props"), model("beasts"), layout, ...PEOPLE.map(model)]);
  const texture = (name: string): Texture => {
    const known = cache.get(name);
    if (known) return known;
    let made!: Texture;
    waiting.push(new Promise((done, fail) => { made = images.load(`${BASE}tex/${name}.webp`, () => done(), undefined, fail); }));
    made.flipY = false;
    made.wrapS = made.wrapT = RepeatWrapping;
    made.anisotropy = 4;
    made.colorSpace = /-n$|^light-/.test(name) ? NoColorSpace : SRGBColorSpace;
    cache.set(name, made);
    return made;
  };
  const each = <T>(make: (body: Group) => T): Record<Who, T> => Object.fromEntries(PEOPLE.map((who, i) => [who, make(people[i]?.scene as Group)])) as Record<Who, T>;
  const later = { region: new Group(), bestiary: new Group(), harvest: new Group() };
  const fill = async (into: Group, name: string): Promise<void> => { if (!into.children.length) into.add((await model(name)).scene); };
  const rest = async (): Promise<void> => { await Promise.all([fill(later.region, "region"), fill(later.bestiary, "bestiaire"), fill(later.harvest, "recolte")]); };
  return { rest, street: street.scene, plants: plants.scene, props: props.scene, beasts: beasts.scene, back: back.scene, ...later, moves: each((body) => fitMoves(moves.animations, moves.scene, body)), layout: plan, texture, settled: () => Promise.all(waiting), people: each((body) => body) };
}

export const meshesOf = (root: Group): Mesh[] => {
  const found: Mesh[] = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => { if ("isMesh" in o) found.push(o as Mesh); });
  return found;
};
