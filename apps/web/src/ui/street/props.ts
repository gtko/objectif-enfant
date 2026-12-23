/** Objets détachés : colis des missions, armes, chapeaux, monstres. Chacun est retrouvé par son nom de Blender. */
import { Group, type Material, Mesh, type Object3D } from "three/webgpu";
import type { Matter } from "./matter";

/** Copie un objet du fichier et lui donne ses matières. Une teinture recolore ce qui porte une image. Rend un groupe vide si le nom est inconnu. */
export function castProp(source: Group, name: string, matter: Matter, dye?: number): Group {
  const found = source.getObjectByName(name), root = new Group();
  if (!found) return root;
  const copy = found.clone(true);
  copy.traverse((o: Object3D) => {
    if (!("isMesh" in o)) return;
    const mesh = o as Mesh, kind = (mesh.material as Material).name;
    mesh.material = matter(kind, dye === undefined ? {} : { dye });
    mesh.castShadow = kind !== "MI_Jelly";
    mesh.receiveShadow = true;
  });
  return root.add(copy);
}
