/** Un combat dans la tour des nuages : les gardiens arrivent, puis l'étage suivant s'ouvre. */
import type { Arena } from "../bestiaire/rules";
import { floorAt } from "../ground";
import { store, streetNow, tell } from "../link";
import type { Cast, State } from "../roster";
import { heartsOf } from "../shop";
import { awayFrom, PLACES } from "../tale/places";
import { climbed, climbs, floorNow, GRAND, guardsOf, prizeOf } from "./tower";

/** Répit entre deux étages, en secondes. */
export const BREATH = 4;
const { x, z, r } = PLACES.trone;
/** Vrai tant que le héros gravit la tour : le chef de l'histoire n'a alors rien à faire ici. */
export function summit(cast: Cast, state: State, dt: number): boolean {
  const { save } = streetNow(), { pack } = cast, away = awayFrom({ x, z }, state.runner.at);
  if (!climbs(save)) { state.breath = 0; return false; }
  if (away > r * 2.2) { pack.summon(null); return true; }
  state.breath -= dt;
  if (pack.guards === 0) {
    const n = floorNow(save), next = climbed(save);
    pack.summon(null);
    state.breath = BREATH;
    state.falls = 0;
    store(next);
    tell({ shout: `Étage ${n} réussi ! +${prizeOf(n)} écus`, foe: null, hearts: heartsOf(next) });
  } else if (pack.guards === null && state.breath <= 0 && away < r - 2) {
    const n = floorNow(save), den: Arena = { x, z, r, boxes: cast.town.wide?.near({ x, z }) ?? [], floor: (p) => floorAt(cast.town, p) };
    pack.summon(guardsOf(n, den), den);
    tell({ shout: n % GRAND === 0 ? `Étage ${n} : un grand monstre !` : `Étage ${n}` });
  }
  return true;
}
