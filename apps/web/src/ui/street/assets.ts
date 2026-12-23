/** Charge la rue : géométrie compressée, textures, animations. Le décor est fabriqué dans Blender. */
import { type AnimationClip, FileLoader, Group, LoadingManager, type Mesh, NoColorSpace, RepeatWrapping, SRGBColorSpace, type Texture, TextureLoader } from "three/webgpu";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { type GLTF, GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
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
export const PEOPLE = ["boy", "girl", "baker", "seller", "walker", "smith"] as const;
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

const files = new Map<string, Promise<GLTF>>(), models = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
/** Un fichier n'est demandé qu'une fois : l'écran de création du héros et la ville se partagent les corps. */
function modelOf(name: string, manager: LoadingManager): Promise<GLTF> {
  const url = `${BASE}${name}.glb`, asked = files.get(name) ?? readPack(url).then((pack) => models.parseAsync(pack, BASE));
  files.set(name, asked);
  manager.itemStart(url);
  // Un échec s'oublie : on pourra redemander le fichier.
  return asked.catch((reason: unknown) => { files.delete(name); throw reason; }).finally(() => manager.itemEnd(url));
}
export type Paint = Pick<Assets, "texture" | "settled">;
const paints = new Map<string, { image: Texture; ready: Promise<void> }>();
/** Les images du jeu, partagées elles aussi ; `settled` attend celles qui ont été demandées ici. */
export function openPaint(manager = new LoadingManager()): Paint {
  const images = new TextureLoader(manager), waiting = new Set<Promise<void>>();
  const paint = (name: string): { image: Texture; ready: Promise<void> } => {
    let image!: Texture;
    const ready = new Promise<void>((done, fail) => { image = images.load(`${BASE}tex/${name}.webp`, () => done(), undefined, fail); });
    ready.catch(() => paints.delete(name));
    image.flipY = false;
    image.wrapS = image.wrapT = RepeatWrapping;
    image.anisotropy = 4;
    image.colorSpace = /-n$|^light-/.test(name) ? NoColorSpace : SRGBColorSpace;
    return { image, ready };
  };
  return {
    texture: (name) => {
      const { image, ready } = paints.get(name) ?? paint(name);
      paints.set(name, { image, ready });
      waiting.add(ready);
      return image;
    },
    settled: () => Promise.all(waiting),
  };
}
const bodyOf = async (who: Who, manager: LoadingManager): Promise<{ body: Group; moves: AnimationClip[] }> => {
  const [{ scene }, moves] = await Promise.all([modelOf(who, manager), modelOf("moves", manager)]);
  return { body: scene as unknown as Group, moves: fitMoves(moves.animations, moves.scene, scene) };
};
export type Bodies<T extends Who = Who> = { people: Record<T, Group>; moves: Record<T, AnimationClip[]> };
/** Des corps et leurs mouvements ajustés. */
export async function loadBodies<T extends Who>(who: readonly T[], manager = new LoadingManager()): Promise<Bodies<T>> {
  const all = await Promise.all(who.map((one) => bodyOf(one, manager))), each = <V>(take: (one: { body: Group; moves: AnimationClip[] }) => V): Record<T, V> => Object.fromEntries(who.map((one, i) => [one, take(all[i] as { body: Group; moves: AnimationClip[] })])) as Record<T, V>;
  return { people: each((one) => one.body), moves: each((one) => one.moves) };
}
/** Quelques fichiers de décor, sans charger la ville. */
export const loadModels = <T extends string>(...names: readonly T[]): Promise<Record<T, Group>> => Promise.all(names.map(async (name) => [name, (await modelOf(name, new LoadingManager())).scene] as const)).then((all) => Object.fromEntries(all) as unknown as Record<T, Group>);

export async function loadAssets(onPart: Tick): Promise<Assets> {
  const manager = new LoadingManager(undefined, (_url, done, total) => onPart(done / total)), scene = async (name: string): Promise<Group> => (await modelOf(name, manager)).scene as unknown as Group;
  const plan = new FileLoader(manager).setResponseType("json").loadAsync(`${BASE}layout.json`) as unknown as Promise<Layout>;
  const [street, back, plants, props, beasts, layout, bodies] = await Promise.all([scene("street"), scene("back"), scene("plants"), scene("props"), scene("beasts"), plan, loadBodies(PEOPLE, manager)]);
  const later = { region: new Group(), bestiary: new Group(), harvest: new Group() };
  const fill = async (into: Group, name: string): Promise<void> => { if (!into.children.length) into.add(await scene(name)); };
  const rest = async (): Promise<void> => { await Promise.all([fill(later.region, "region"), fill(later.bestiary, "bestiaire"), fill(later.harvest, "recolte")]); };
  return { rest, street, back, plants, props, beasts, ...later, ...bodies, layout, ...openPaint(manager) };
}

export const meshesOf = (root: Group): Mesh[] => {
  const found: Mesh[] = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => { if ("isMesh" in o) found.push(o as Mesh); });
  return found;
};
