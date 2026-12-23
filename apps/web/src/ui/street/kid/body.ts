/** Le personnage de l'enfant : un corps, deux tenues, cinq coiffures et une capuche dans le même fichier. On montre ce qui est choisi. */
import { type AnimationClip, type Group, type Material, type Mesh, Vector3 } from "three/webgpu";
import { type Actor, castActor, type Shape } from "../actor";
import type { Matter } from "../matter";
import { type Body, colorOf, type Look } from "./look";

export interface Kid extends Actor { /** Prend cette apparence ; `cloth` : couleur d'une tenue gagnée dans le jeu, à la place de la sienne. */ wear(look: Look, cloth?: number): void }
export interface KidStock { people: Record<Body, Group>; moves: Record<Body, readonly AnimationClip[]>; matter: Matter }

/** Rang de la forme « i », coins des lèvres tirés. */
const WIDE = 2, SMILE = 0.35;
/** Pièce affichée ou non, d'après le début de son nom dans le fichier. */
export function isWorn(piece: string, look: Look): boolean {
  const hooded = look.hair === "capuche", [kind = ""] = piece.split("_");
  if (kind.startsWith("hair-")) return kind === `hair-${look.hair}`;
  if (kind === "hood") return hooded;
  if (kind === "open") return !hooded;
  return kind === "face" || kind === look.outfit;
}
const dyeOf = (kind: string, look: Look, cloth: number): number | undefined => {
  if (/Ranger|Peasant/.test(kind)) return cloth;
  if (/Superhero/.test(kind)) return colorOf(look, "skin");
  if (/Eyes/.test(kind)) return colorOf(look, "eyes");
  return /Hair/.test(kind) ? colorOf(look, "tone") : undefined;
};

export function castKid({ people, moves, matter }: KidStock, look: Look, shape: Pick<Shape, "size" | "head"> = { size: 0.76, head: 1.55 }): Kid {
  const actor = castActor(people[look.body], moves[look.body], matter, shape), pieces: { mesh: Mesh; piece: string; kind: string }[] = [];
  actor.root.traverse((o) => {
    if (!("isMesh" in o)) return;
    const mesh = o as Mesh, piece = [mesh.name, mesh.parent?.name ?? ""].find((n) => /^(ranger|peasant|hood|open|face|hair-)/.test(n));
    if (mesh.morphTargetInfluences?.length === 3) mesh.morphTargetInfluences[WIDE] = SMILE;
    if (piece) pieces.push({ mesh, piece, kind: ((mesh.material as Material).name.split("|")[0] ?? "") });
  });
  // Des épaules d'enfant, et un léger sourire au repos.
  actor.root.children[0]?.scale.multiply(new Vector3(look.body === "boy" ? 0.88 : 0.94, 1, 0.94));
  const wear = (next: Look, cloth = colorOf(next, "cloth")): void => {
    for (const { mesh, piece, kind } of pieces) {
      const dye = dyeOf(kind, next, cloth);
      mesh.visible = isWorn(piece, next);
      if (mesh.visible) mesh.material = matter(kind, dye === undefined ? {} : { dye });
    }
  };
  wear(look);
  return { ...actor, wear };
}
