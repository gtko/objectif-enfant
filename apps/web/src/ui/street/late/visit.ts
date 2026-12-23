/** Le combat contre le géant de la semaine, dans son repaire. */
import { floorAt } from "../ground";
import { store, streetNow, tell } from "../link";
import type { Cast, State } from "../roster";
import { awayFrom, PLACES } from "../tale/places";
import { REWARD, slain, spawnGiant, stalks } from "./giant";

/** Distance à laquelle il se montre. */
const NEAR = 60;
/** Vrai tant que le héros cherche le géant : le chef de l'histoire laisse alors la place. */
export function visit(cast: Cast, state: State): boolean {
  const { save } = streetNow(), giant = stalks(save), { pack } = cast;
  if (!giant) return false;
  const { x, z, r } = PLACES[giant.place];
  if (awayFrom({ x, z }, state.runner.at) > NEAR) { pack.summon(null); return true; }
  if (pack.guards === 0) {
    pack.summon(null);
    store(slain(save));
    tell({ shout: `Géant vaincu ! +${REWARD.coins} écus et ${REWARD.dust} poussières d'étoile`, foe: null });
    return true;
  }
  const den = { x, z, r, boxes: cast.town.wide?.near({ x, z }) ?? [], floor: (p: { x: number; z: number }) => floorAt(cast.town, p) };
  if (pack.guards === null) pack.summon([spawnGiant(save, giant, den)], den);
  return true;
}
