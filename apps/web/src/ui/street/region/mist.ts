/** Apparition en douceur : au bord de sa portée, un objet se dessine point par point au lieu de surgir. */
import { Vector2 } from "three/webgpu";
import { interleavedGradientNoise, positionWorld, screenCoordinate, uniform } from "three/tsl";

/** Là où est le héros ; toutes les distances partent de lui. */
export const focus = uniform(new Vector2());
/** Largeur de la bande où l'objet se fond. */
export const BAND = 8;
/** Portée de chaque objet, lue sur lui : une même matière sert aux arbres et aux buissons. */
const reach = uniform(1e4).onObjectUpdate(({ object }) => (object?.userData.reach as number | undefined) ?? 1e4);
const speck = interleavedGradientNoise(screenCoordinate);

/** Visible à moins de `userData.reach` du héros. */
export const nearMask = () => reach.sub(positionWorld.xz.distance(focus)).div(BAND).greaterThan(speck);
/** L'image lointaine prend le relais exactement où le vrai modèle s'efface, puis se perd dans la brume. */
export function farMask(at: Parameters<typeof focus.distance>[0], from: ReturnType<typeof uniform<"float", number>>, to: ReturnType<typeof uniform<"float", number>>) {
  const long = focus.distance(at);
  return from.sub(long).div(BAND).lessThanEqual(speck).and(to.sub(long).div(BAND * 5).greaterThan(speck));
}
