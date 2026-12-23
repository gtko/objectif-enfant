/** Charge la rue : géométrie compressée, textures, animations. Le décor est fabriqué dans Blender. */
import { type AnimationClip, FileLoader, type Group, LoadingManager, type Mesh, NoColorSpace, RepeatWrapping, SRGBColorSpace, type Texture, TextureLoader } from "three/webgpu";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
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
  street: Group; plants: Group; /** Colis, armes, herbes. */ props: Group; /** Maisons, objets et plantes de la région. */ region: Group; /** Petit compagnon et chapeaux. */ beasts: Group; /** Bêtes de l'île et chefs. */ bestiary: Group; /** Ressources, poissons, canne à pêche. */ harvest: Group; layout: Layout; people: Record<Who, Group>; /** Les mouvements, ajustés au corps de chacun. */ moves: Record<Who, AnimationClip[]>;
  /** Texture peinte, ou carte de relief si le nom finit par « -n ». */
  texture(name: string): Texture;
  /** Attend les images demandées, pour ne jamais montrer un décor noir. */
  settled(): Promise<unknown>;
}

export const BASE = "/rue/";
export type Tick = (part: number) => void;

export async function loadAssets(onPart: Tick): Promise<Assets> {
  const manager = new LoadingManager(undefined, (_url, done, total) => onPart(done / total));
  const models = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder), images = new TextureLoader(manager), cache = new Map<string, Texture>(), waiting: Promise<void>[] = [];
  const model = (name: string) => models.loadAsync(`${BASE}${name}.glb`);
  const layout = new FileLoader(manager).setResponseType("json").loadAsync(`${BASE}layout.json`) as unknown as Promise<Layout>;
  const [street, plants, moves, props, beasts, region, bestiary, harvest, plan, ...people] = await Promise.all([model("street"), model("plants"), model("moves"), model("props"), model("beasts"), model("region"), model("bestiaire"), model("recolte"), layout, ...PEOPLE.map(model)]);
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
  return { street: street.scene, plants: plants.scene, props: props.scene, beasts: beasts.scene, bestiary: bestiary.scene, harvest: harvest.scene, region: region.scene, moves: each((body) => fitMoves(moves.animations, moves.scene, body)), layout: plan, texture, settled: () => Promise.all(waiting), people: each((body) => body) };
}

export const meshesOf = (root: Group): Mesh[] => {
  const found: Mesh[] = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => { if ("isMesh" in o) found.push(o as Mesh); });
  return found;
};
